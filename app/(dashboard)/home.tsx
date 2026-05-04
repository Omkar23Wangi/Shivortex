import { getAlertSessionsCount } from "@/services/alertService";
import { and, desc, eq } from "drizzle-orm";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import {
  AlertTriangle,
  ChevronRight,
  CreditCard,
  Zap,
} from "lucide-react-native";
import React, { useEffect, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions
} from "react-native";
import { AIPredictions } from "../../components/AIPredictions";
import { CriticalAlert } from "../../components/CriticalAlert";
import { Speedometer } from "../../components/Speedometer";
import { Colors } from "../../constants/Colors";
import { useDevices } from "../../context/DeviceContext";
import { db } from "../../db";
import { powerCptHoursData, predictions } from "../../db/schema";
import {
  calculateTotalMonthlyBill,
  getMonthlyConsumption,
  getPredictedMonthlyUnits,
} from "../../services/billService";
import { sendLocalNotification } from "../../services/notificationService";

export default function HomeScreen() {
  const { width } = useWindowDimensions();
  const { currentDeviceId, isOnline, latestSensorData } = useDevices();
  const [data, setData] = useState({
    voltage: 0,
    current: 0,
    power: 0,
    alert: false,
  });
  const [totalAlerts, setTotalAlerts] = useState(0);
  const [bill, setBill] = useState(0);
  const [units, setUnits] = useState(0);
  const [predictedUnits, setPredictedUnits] = useState(0);
  const [showAlert, setShowAlert] = useState(false);
  const [historicalData, setHistoricalData] = useState<any[]>([]);
  const router = useRouter();

  // Siren/Alert Logic synced with context
  useEffect(() => {
    if (isOnline && latestSensorData?.alert) {
      if (!showAlert) {
        setShowAlert(true);
        sendLocalNotification("Attention!", "Please check your shivortex device");
      }
    } else if (showAlert) {
      setShowAlert(false);
    }
  }, [isOnline, latestSensorData?.alert]);

  // Update UI data based on online status
  useEffect(() => {
    if (isOnline && latestSensorData) {
      setData({
        voltage: latestSensorData.voltage || 0,
        current: latestSensorData.current || 0,
        power: latestSensorData.power || 0,
        alert: latestSensorData.alert || false,
      });
    } else {
      // Force 0 when offline as requested
      setData({ voltage: 0, current: 0, power: 0, alert: false });
    }
  }, [isOnline, latestSensorData]);

  // Removed local audio setup as it is now in CriticalAlert component

  // Fetch dashboard stats (non-realtime)
  useEffect(() => {
    if (!currentDeviceId) {
      setTotalAlerts(0);
      setBill(0);
      setUnits(0);
      setHistoricalData([]);
      return;
    }
    const fetchStats = async () => {
      try {
        // Fetch Total Alerts (Using specialized session grouping logic)
        const sessions = await getAlertSessionsCount(currentDeviceId, 60000);
        setTotalAlerts(sessions);

        // Fetch Monthly Consumption (Actual Usage)
        const consumedUnits = await getMonthlyConsumption(currentDeviceId);
        setUnits(consumedUnits);

        // Fetch the latest "perfect" prediction from AI/DB
        const latestPrediction = await db.select()
          .from(predictions)
          .where(eq(predictions.device_id, currentDeviceId))
          .orderBy(desc(predictions.createdAt))
          .limit(1);

        if (latestPrediction.length > 0 && (latestPrediction[0].predicted_consumption || 0) > 0) {
          const pred = latestPrediction[0].predicted_consumption || 0;
          setPredictedUnits(pred);
          setBill(calculateTotalMonthlyBill(pred));
        } else {
          // Fallback to average-based assumption if no AI prediction exists or is 0
          const predicted = getPredictedMonthlyUnits(consumedUnits);
          // Ensure predicted is at least equal to current consumed units
          const finalPredicted = Math.max(consumedUnits, predicted);
          setPredictedUnits(finalPredicted);
          setBill(calculateTotalMonthlyBill(finalPredicted));
        }

        // Fetch Historical Data for AIPredictions
        const history = await db.select()
          .from(powerCptHoursData)
          .where(and(eq(powerCptHoursData.deviceId, currentDeviceId)))
          .orderBy(desc(powerCptHoursData.createdAt))
          .limit(24);
        setHistoricalData(history);
      } catch (error) {

      }
    };

    fetchStats();
  }, [currentDeviceId, showAlert]);

  const handleSilent = () => {
    // Component handles internal sound state
  };

  // Calculate dynamic speedometer sizes for responsiveness
  // 1+2 Grid for Mobile, 3-Column for Tablet/Desktop
  const isMobile = width < 600;
  const mainGaugeSize = isMobile ? width * 0.6 : (width - 80) / 3;
  const subGaugeSize = isMobile ? (width - 60) / 2 : (width - 80) / 3;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <LinearGradient
        colors={["#000000", "#0a0a0a"]}
        style={styles.headerGradient}
      >
        <View style={styles.speedometerContainer}>
          {/* Voltage - Main Gauge */}
          <View
            style={{
              width: isMobile ? "100%" : (width - 80) / 3,
              alignItems: "center",
              marginBottom: isMobile ? 20 : 0,
            }}
          >
            <Speedometer
              value={data.voltage}
              min={0}
              max={300}
              label=""
              unit="V"
              color={Colors.voltage}
              size={mainGaugeSize}
            />
            <Text style={[styles.gaugeLabel]}>VOLTAGE</Text>
          </View>

          {/* Current & Power - Sub Gauges */}
          <View
            style={{
              width: isMobile ? "50%" : (width - 80) / 3,
              alignItems: "center",
            }}
          >
            <Speedometer
              value={data.current}
              min={0}
              max={10}
              label=""
              unit="A"
              color={Colors.current}
              size={subGaugeSize}
            />
            <Text style={[styles.gaugeLabel]}>CURRENT</Text>
          </View>
          <View
            style={{
              width: isMobile ? "50%" : (width - 80) / 3,
              alignItems: "center",
            }}
          >
            <Speedometer
              value={data.power}
              min={0}
              max={2000}
              label=""
              unit="W"
              color={Colors.power}
              size={subGaugeSize}
            />
            <Text style={[styles.gaugeLabel]}>POWER</Text>
          </View>
        </View>
      </LinearGradient>


      {!currentDeviceId ? (
        <View style={styles.emptyState}>
          <CreditCard size={48} color={Colors.textDim} />
          <Text style={styles.emptyStateTitle}>No Device Connected</Text>
          <Text style={styles.emptyStateText}>
            Please connect a device to see your power consumption and bill
            details.
          </Text>
          <TouchableOpacity
            style={styles.connectButton}
            onPress={() => router.push("/(dashboard)/add-device")}
          >
            <LinearGradient
              colors={Colors.gradient}
              style={styles.buttonGradient}
            >
              <Text style={styles.connectButtonText}>Connect Device</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.cardsContainer}>
          <TouchableOpacity
            style={styles.card}
            onPress={() => router.push("/(dashboard)/reports")}
          >
            <View style={styles.cardHeader}>
              <View style={styles.cardInfo}>
                <AlertTriangle size={24} color={Colors.error} />
                <Text style={styles.cardTitle}>Alert History</Text>
              </View>
              <ChevronRight
                size={20}
                color={Colors.textDim}
              />
            </View>
            <View style={styles.alertValueRow}>
              <Text style={styles.cardLabel}>Total Alerts:</Text>
              <View style={styles.alertBadge}>
                <Text style={styles.alertBadgeText}>{totalAlerts}</Text>
              </View>
            </View>
          </TouchableOpacity>

          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.cardInfo}>
                <Zap size={24} color={Colors.primary} />
                <Text style={styles.cardTitle}>Monthly Predicted Bill</Text>
              </View>
            </View>
            <View style={styles.billDisplay}>
              <Text style={styles.billAmountSymbol}>₹</Text>
              <Text style={styles.billAmountText}>{bill.toFixed(2)}</Text>
            </View>

            <View style={styles.billGrid}>
              <View style={styles.billGridItem}>
                <Text style={styles.billGridLabel}>{new Date().toLocaleString('default', { month: 'long' }).toUpperCase()} MONTH USAGE</Text>
                <Text style={styles.billGridValue}>{predictedUnits.toFixed(2)} Units</Text>
              </View>
              <View style={styles.billGridDivider} />
              <View style={styles.billGridItem}>
                <Text style={styles.billGridLabel}>ACTUAL USAGE</Text>
                <Text style={styles.billGridValue}>{units.toFixed(2)} Units</Text>
              </View>
            </View>
          </View>

          <AIPredictions historicalData={historicalData} deviceId={currentDeviceId} />
        </View>
      )}

      <CriticalAlert
        visible={showAlert}
        onMute={handleSilent}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    paddingBottom: 30,
  },
  headerGradient: {
    paddingTop: 20,
    paddingBottom: 25,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    marginBottom: 20,
  },
  speedometerContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  gaugeLabel: {
    color: '#94A3B8',
    fontSize: 20,
    fontFamily: 'Ubuntu-Bold',
    textAlign: 'center',
    letterSpacing: 2,
    opacity: 0.9,
  },
  cardsContainer: {
    paddingHorizontal: 15,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 24,
    padding: 24,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  cardInfo: {
    flexDirection: "row",
    alignItems: "center",
  },
  cardTitle: {
    fontSize: 16,
    fontFamily: 'Ubuntu-Bold',
    color: Colors.text,
    marginLeft: 12,
  },
  alertValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 5,
  },
  cardLabel: {
    fontSize: 18,
    fontFamily: 'Ubuntu-Bold',
    color: Colors.text,
    marginRight: 15,
  },
  alertBadge: {



  },
  alertBadgeText: {
    color: '#FFF',
    fontSize: 18,
    fontFamily: 'Ubuntu-Bold',
  },
  billDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 10,
  },
  billAmountSymbol: {
    fontSize: 28,
    fontFamily: 'Ubuntu-Bold',
    color: Colors.primary,
    marginRight: 8,
    marginTop: 4,
  },
  billAmountText: {
    fontSize: 42,
    fontFamily: 'Ubuntu-Bold',
    color: Colors.primary,
  },
  billGrid: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.2)',
    borderRadius: 16,
    padding: 15,
    marginTop: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.03)',
  },
  billGridItem: {
    flex: 1,
    alignItems: 'center',
  },
  billGridLabel: {
    fontSize: 10,
    fontFamily: 'Ubuntu-Bold',
    color: '#94A3B8',
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  billGridValue: {
    fontSize: 16,
    fontFamily: 'Ubuntu-Bold',
    color: '#FFF',
  },
  billGridDivider: {
    width: 1,
    height: '100%',
    backgroundColor: '#2D2D39',
    marginHorizontal: 5,
  },
  reportButton: {
    backgroundColor: Colors.surfaceLight,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  reportButtonText: {
    color: Colors.primary,
    fontWeight: "700",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.9)",
    justifyContent: "center",
    alignItems: "center",
  },
  alertBox: {
    width: "85%",
    backgroundColor: Colors.surface,
    borderRadius: 24,
    padding: 30,
    alignItems: "center",
    borderWidth: 2,
    borderColor: Colors.error,
  },
  alertTitle: {
    fontWeight: "900",
    color: Colors.error,
    marginTop: 20,
    textAlign: "center",
  },
  alertMessage: {
    fontSize: 14,
    color: Colors.text,
    textAlign: "center",
    marginTop: 10,
    marginBottom: 30,
  },
  silentButton: {
    backgroundColor: Colors.error,
    paddingVertical: 15,
    paddingHorizontal: 40,
    borderRadius: 12,
  },
  silentButtonText: {
    color: "#fff",
    fontWeight: "700",
  },
  emptyState: {
    backgroundColor: Colors.surface,
    borderRadius: 24,
    padding: 40,
    marginHorizontal: 15,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  emptyStateTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: Colors.text,
    marginTop: 20,
    marginBottom: 10,
  },
  emptyStateText: {
    fontSize: 14,
    color: Colors.textDim,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 25,
  },
  connectButton: {
    width: "100%",
    height: 56,
    borderRadius: 16,
    overflow: "hidden",
  },
  buttonGradient: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  connectButtonText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 16,
  },
});
