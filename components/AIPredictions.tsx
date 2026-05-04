import { LinearGradient } from "expo-linear-gradient";
import {
  Brain,
  ChevronRight,
  Clock,
  History,
  RefreshCw,
  ShieldCheck,
  TrendingDown,
  X,
  Zap,
} from "lucide-react-native";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { Colors } from "../constants/Colors";
import { useDevices } from "../context/DeviceContext";
import {
  analyzeUsageAndPredictBill,
  getAllSavedPredictions,
  getLatestSavedPrediction,
} from "../services/aiService";

interface AIPredictionsProps {
  deviceId: string | null;
  historicalData: any[];
}

export const AIPredictions = ({
  deviceId,
  historicalData,
}: AIPredictionsProps) => {
  const [loading, setLoading] = useState(false);
  const [predictionObj, setPredictionObj] = useState<any | null>(null);
  const [historyList, setHistoryList] = useState<any[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const { width } = useWindowDimensions();
  const { ownedDevices } = useDevices();
  const isOwner = ownedDevices.some((d) => d.deviceId === deviceId);

  const fetchSavedPrediction = async () => {
    if (!deviceId) return;
    try {
      const saved = await getLatestSavedPrediction(deviceId);
      if (saved) {
        setPredictionObj(saved);
        return true;
      }
    } catch (error) { }
    return false;
  };

  const fetchHistory = async () => {
    if (!deviceId) return;
    try {
      const history = await getAllSavedPredictions(deviceId);
      setHistoryList(history);
    } catch (error) { }
  };

  const generateAnalysis = async () => {
    if (!deviceId) return;

    setLoading(true);
    try {
      const result = await analyzeUsageAndPredictBill(deviceId);

      // If the service returns a message (insufficient data, error string, etc.)
      if (result && typeof result === "string") {
        if (
          result.includes("###") &&
          !result.includes("Error") &&
          !result.includes("Failed") &&
          !result.includes("Insufficient")
        ) {
          setPredictionObj({
            reduction_tips: result,
            predicted_at: new Date().toISOString(),
          });
        }
      }

      // Always attempt to refresh history to show latest state
      await fetchHistory();
    } catch (error) {

    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (deviceId) {
      fetchSavedPrediction();
      fetchHistory();
    }
  }, [deviceId]);

  const renderSection = (
    title: string,
    content: string,
    icon: any,
    color: string,
  ) => (
    <View style={styles.card}>
      <LinearGradient
        colors={["#1a1a1a", "#0a0a0a"]}
        style={styles.cardGradient}
      >
        <View style={styles.cardHeader}>
          <View
            style={[styles.iconContainer, { backgroundColor: color + "20" }]}
          >
            {icon}
          </View>
          <Text style={[styles.cardTitle, { color }]}>{title}</Text>
        </View>
        <Text style={styles.cardContent}>{content.trim()}</Text>
      </LinearGradient>
    </View>
  );

  const parseAnalysis = (text: string) => {
    if (!text) return null;
    if (
      text.includes("Error") ||
      text.includes("Failed") ||
      text.includes("Unavailable") ||
      text.includes("Insufficient")
    ) {
      return null;
    }

    // Split purely by our prompt delimiter "###"
    const sections = text.split("###").filter((s) => s.trim() !== "");
    return sections.map((section, index) => {
      const lines = section.trim().split("\n");
      const title = lines[0].trim().replace(/^[\d\.\sI]+/g, ""); // Remove optional numbering
      const content = lines.slice(1).join("\n").trim();

      let icon = <Brain size={20} color={Colors.primary} />;
      let color = Colors.primary;

      if (title.toLowerCase().includes("consumption")) {
        icon = <Zap size={20} color={Colors.current} />;
        color = Colors.current;
      } else if (
        title.toLowerCase().includes("reduction") ||
        title.toLowerCase().includes("trends")
      ) {
        icon = <TrendingDown size={20} color={Colors.power} />;
        color = Colors.power;
      } else if (title.toLowerCase().includes("safety")) {
        icon = <ShieldCheck size={20} color={Colors.voltage} />;
        color = Colors.voltage;
      } else if (title.toLowerCase().includes("bill")) {
        icon = <TrendingDown size={20} color="#4ADE80" />;
        color = "#4ADE80";
      }

      return (
        <View
          key={index}
          style={{
            width: width > 900 ? "31%" : width > 600 ? "48%" : "100%",
            marginBottom: 15,
          }}
        >
          {renderSection(title || "Insight", content, icon, color)}
        </View>
      );
    });
  };

  const formatDate = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return {
        day: date.toLocaleDateString([], {
          month: "short",
          day: "numeric",
          year: "numeric",
        }),
        time: date.toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
        }),
      };
    } catch (e) {
      return { day: "", time: "" };
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View style={[styles.titleGroup, { flexShrink: 1, paddingRight: 5 }]}>
          <Brain color={Colors.primary} size={width < 400 ? 18 : 24} />
          <Text
            style={[
              styles.title,
              {
                flexShrink: 1,
                fontSize: width < 400 ? 15 : 20,
                letterSpacing: width < 400 ? 0 : 1,
                marginLeft: width < 400 ? 6 : 10,
              },
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            AI Smart Insights
          </Text>
        </View>
        <View style={[styles.actionsGroup, { flexShrink: 0 }]}>
          {historyList.length > 0 && (
            <TouchableOpacity
              style={styles.historyButton}
              onPress={() => setShowHistory(true)}
            >
              <History size={18} color={Colors.textDim} />
            </TouchableOpacity>
          )}
          {isOwner && (
            <TouchableOpacity
              onPress={generateAnalysis}
              disabled={loading}
              style={[
                styles.refreshButton,
                loading && styles.refreshButtonDisabled,
              ]}
            >
              {loading ? (
                <ActivityIndicator size="small" color={Colors.primary} />
              ) : (
                <RefreshCw
                  size={20}
                  color={predictionObj ? Colors.primary : Colors.textDim}
                />
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>

      {loading && !predictionObj ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Generating insights...</Text>
        </View>
      ) : predictionObj ? (
        <View>
          <View style={styles.timestampContainer}>
            <Clock
              size={14}
              color={Colors.textDim}
              style={{ marginRight: 6 }}
            />
            <Text style={styles.timestampText}>
              Latest Prediction: {formatDate(predictionObj.predicted_at).day} at{" "}
              {formatDate(predictionObj.predicted_at).time}
            </Text>
          </View>
          <View style={styles.grid}>
            {parseAnalysis(predictionObj.reduction_tips)}
          </View>
        </View>
      ) : (
        <View style={styles.emptyContainer}>
          <Brain
            size={48}
            color={Colors.textDim}
            style={{ marginBottom: 15 }}
          />
          <Text style={styles.emptyTitle}>No AI Insights Yet</Text>
          <Text style={styles.emptyText}>
            Tap the refresh button to generate AI-powered insights from your
            usage data.
          </Text>
        </View>
      )}

      {/* History Modal */}
      <Modal
        visible={showHistory}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowHistory(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalContent,
              width > 700 && { width: 600, alignSelf: "center" },
            ]}
          >
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <History
                  size={20}
                  color={Colors.primary}
                  style={{ marginRight: 10 }}
                />
                <Text style={styles.modalTitle}>Prediction History</Text>
              </View>
              <TouchableOpacity onPress={() => setShowHistory(false)}>
                <X size={24} color={Colors.textDim} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.historyList}>
              {historyList.length === 0 ? (
                <Text style={styles.emptyText}>No history available.</Text>
              ) : (
                historyList.map((item, idx) => {
                  const dateObj = formatDate(item.predicted_at);
                  return (
                    <TouchableOpacity
                      key={item.id || idx}
                      style={styles.historyItem}
                      onPress={() => {
                        setPredictionObj(item);
                        setShowHistory(false);
                      }}
                    >
                      <View style={styles.historyIconBox}>
                        <Brain size={20} color={Colors.primary} />
                      </View>
                      <View style={styles.historyDetails}>
                        <Text style={styles.historyDate}>{dateObj.day}</Text>
                        <Text style={styles.historyTime}>{dateObj.time}</Text>
                      </View>
                      <ChevronRight size={20} color={Colors.textDim} />
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 20,
    width: "100%",
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
  },
  titleGroup: {
    flexDirection: "row",
    alignItems: "center",
  },
  actionsGroup: {
    flexDirection: "row",
    alignItems: "center",
  },
  historyButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1A1A1A",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginRight: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  historyButtonText: {
    color: Colors.textDim,
    fontSize: 14,
    fontFamily: "Ubuntu-Medium",
    marginLeft: 6,
  },
  title: {
    fontSize: 20,
    fontFamily: "Ubuntu-Bold",
    color: "#FFFFFF",
    marginLeft: 10,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  refreshButton: {
    padding: 8,
    borderRadius: 12,
    backgroundColor: "#1A1A1A",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  refreshButtonDisabled: {
    opacity: 0.5,
  },
  timestampContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
    opacity: 0.8,
    backgroundColor: "#1A1A1A",
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  timestampText: {
    color: Colors.textDim,
    fontSize: 12,
    fontFamily: "Ubuntu-Medium",
  },
  loadingContainer: {
    height: 200,
    justifyContent: "center",
    alignItems: "center",
  },
  errorContainer: {
    padding: 30,
    alignItems: "center",
    backgroundColor: "rgba(239, 68, 68, 0.05)",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(239, 68, 68, 0.2)",
    marginVertical: 10,
  },
  errorIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "rgba(239, 68, 68, 0.1)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  errorTitle: {
    fontSize: 18,
    fontFamily: "Ubuntu-Bold",
    color: Colors.text,
    marginBottom: 15,
    textAlign: "center",
  },
  errorMessage: {
    fontSize: 14,
    color: Colors.textDim,
    fontFamily: "Ubuntu-Regular",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 25,
    paddingHorizontal: 10,
  },
  retryButton: {
    backgroundColor: Colors.primary,
    paddingVertical: 12,
    paddingHorizontal: 30,
    borderRadius: 12,
  },
  retryButtonText: {
    color: "#fff",
    fontFamily: "Ubuntu-Bold",
    fontSize: 16,
  },
  loadingText: {
    marginTop: 15,
    color: Colors.textDim,
    fontSize: 14,
    fontFamily: "Ubuntu-Medium",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  card: {
    borderRadius: 20,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#333",
    elevation: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    backgroundColor: Colors.surface,
    flex: 1,
  },
  cardGradient: {
    padding: 20,
    minHeight: 160,
    flex: 1,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.1)",
  },
  iconContainer: {
    padding: 10,
    borderRadius: 12,
    marginRight: 12,
  },
  cardTitle: {
    fontSize: 15,
    fontFamily: "Ubuntu-Bold",
    textTransform: "uppercase",
    letterSpacing: 1,
    flex: 1,
  },
  cardContent: {
    fontSize: 14,
    color: "#E2E8F0",
    lineHeight: 24,
    fontFamily: "Ubuntu-Regular",
    textAlign: "left",
  },
  emptyContainer: {
    padding: 40,
    alignItems: "center",
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: "Ubuntu-Bold",
    color: Colors.text,
    marginBottom: 10,
    textAlign: "center",
  },
  emptyText: {
    color: Colors.textDim,
    textAlign: "center",
    fontFamily: "Ubuntu-Regular",
    lineHeight: 22,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.85)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    padding: 20,
    minHeight: "60%",
    maxHeight: "90%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: "Ubuntu-Bold",
    color: Colors.text,
  },
  historyList: {
    flex: 1,
  },
  historyItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.05)",
  },
  historyIconBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primary + "15",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 15,
  },
  historyDetails: {
    flex: 1,
  },
  historyDate: {
    fontSize: 16,
    fontFamily: "Ubuntu-Bold",
    color: Colors.text,
    marginBottom: 4,
  },
  historyTime: {
    fontSize: 13,
    fontFamily: "Ubuntu-Regular",
    color: Colors.textDim,
  },
});
