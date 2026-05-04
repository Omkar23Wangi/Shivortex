import { useUser } from "@clerk/expo";
import { useFocusEffect } from "@react-navigation/native";
import { and, eq, sql } from "drizzle-orm";
import { CameraView, useCameraPermissions } from "expo-camera";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Camera, CheckCircle, Cpu, LogOut, Plus, Shield, Trash2, Wifi, X } from "lucide-react-native";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import Toast from 'react-native-toast-message';
import { Colors } from "../../constants/Colors";
import { useDevices } from "../../context/DeviceContext";
import { useLoading } from "../../context/LoadingContext";
import { db } from "../../db";
import { deviceId as deviceTable, friends } from "../../db/schema";

export default function AddDeviceScreen() {
  const { width, height } = useWindowDimensions();
  const { user } = useUser();
  const { refreshDevices, updateCurrentDeviceId, ownedDevices, sharedDevices, disownDevice, leaveSharedDevice } = useDevices();
  const [deviceIdInput, setDeviceIdInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const { startLoading, stopLoading } = useLoading();
  const router = useRouter();

  useFocusEffect(
    useCallback(() => {
      setSuccess(false);
      setDeviceIdInput("");
    }, [])
  );

  const handleBarCodeScanned = ({ data }: { data: string }) => {
    setIsScanning(false);
    const cleanedId = data.trim();
    setDeviceIdInput(cleanedId);
    // Directly process the scanned ID
    handleAddDevice(cleanedId);
  };

  const startScan = async () => {
    if (!permission) {
      const { status } = await requestPermission();
      if (status !== "granted") {
        Toast.show({ type: 'error', text1: 'Permission Denied', text2: "Camera permission is required to scan QR codes." });
        return;
      }
    } else if (permission.status !== "granted") {
      const { status } = await requestPermission();
      if (status !== "granted") {
        Toast.show({ type: 'error', text1: 'Permission Denied', text2: "Camera permission is required to scan QR codes." });
        return;
      }
    }
    setIsScanning(true);
  };

  const handleAddDevice = async (scannedId?: string) => {
    const targetId = (scannedId || deviceIdInput).trim();
    if (!targetId) return;
    setLoading(true);
    startLoading();
    try {
      const userEmail = user?.primaryEmailAddress?.emailAddress || "unknown";

      // Check if device already exists in the system
      const existing = await db
        .select()
        .from(deviceTable)
        .where(sql`LOWER(${deviceTable.deviceId}) = LOWER(${targetId})`)
        .limit(1);

      if (existing.length === 0) {
        Toast.show({ type: 'error', text1: 'Not Found', text2: "Device ID not found in system. Please enter a valid ID." });
        setLoading(false);
        return;
      }

      const device = existing[0];

      // Robust check for ownership:
      const ownerVal = device.owner ? String(device.owner).toLowerCase() : null;
      const isUnowned =
        !ownerVal ||
        ownerVal === "null" ||
        ownerVal === "false" ||
        ownerVal === "undefined";

      if (isUnowned) {
        // --- CASE 1: CLAIM OWNERSHIP ---
        await db
          .update(deviceTable)
          .set({
            owner: user!.id,
            email: userEmail,
            isOwned: true,
          })
          .where(eq(deviceTable.id, device.id));

        setSuccess(true);
      } else if (device.owner === user?.id) {
        // --- CASE 2: ALREADY OWNED BY ME ---
        if (scannedId) {
          Toast.show({ type: 'info', text1: 'Already Owned', text2: "You are already the owner of this device." });
        } else {
          // Manual refresh
          setSuccess(true);
        }
      } else {
        // --- CASE 3: JOIN AS MEMBER (FRIEND) ---
        // Check if already a friend - use device.deviceId from DB for consistency
        const existingFriend = await db
          .select()
          .from(friends)
          .where(
            and(
              eq(friends.deviceId, device.deviceId),
              eq(friends.friend_email, userEmail)
            )
          )
          .limit(1);

        if (existingFriend.length > 0) {
          Toast.show({ type: 'info', text1: 'Already Shared', text2: "You already have access to this device." });
        } else {
          // Add as accepted friend/member directly
          await db.insert(friends).values({
            deviceId: device.deviceId,
            owner_email: device.email || "unknown",
            friend_email: userEmail,
            status: "accepted",
          });
          setSuccess(true);
        }
      }

      await refreshDevices();
      await updateCurrentDeviceId(device.deviceId);
    } catch (error) {

      Toast.show({ type: 'error', text1: 'Error', text2: "Something went wrong. Please try again." });
    } finally {
      setLoading(false);
      stopLoading();
    }
  };

  if (success) {
    return (
      <View style={styles.container}>
        <View style={styles.successContainer}>
          <CheckCircle size={width > 400 ? 80 : 60} color={Colors.success} />
          <Text
            style={[styles.successTitle, { fontSize: width > 400 ? 26 : 22 }]}
          >
            Connected Successfully!
          </Text>
          <Text style={styles.successText}>
            Your device {deviceIdInput} is now linked to your account.
          </Text>
          <TouchableOpacity
            style={[styles.doneButton, { width: width * 0.8 }]}
            onPress={() => router.replace("/(dashboard)/home")}
          >
            <LinearGradient colors={Colors.gradient} style={styles.btnGradient}>
              <Text style={styles.doneButtonText}>Go to Dashboard</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (isScanning) {
    return (
      <View style={styles.scannerContainer}>
        <CameraView
          style={StyleSheet.absoluteFillObject}
          onBarcodeScanned={handleBarCodeScanned}
          barcodeScannerSettings={{
            barcodeTypes: ["qr"],
          }}
        />
        <View style={styles.overlay}>
          <View style={styles.unfocusedContainer} />
          <View style={styles.focusedRow}>
            <View style={styles.unfocusedContainer} />
            <View style={styles.focusedContainer} />
            <View style={styles.unfocusedContainer} />
          </View>
          <View style={styles.unfocusedContainer} />
        </View>
        <TouchableOpacity
          style={styles.closeScanner}
          onPress={() => setIsScanning(false)}
        >
          <X size={30} color="#fff" />
        </TouchableOpacity>
        <View style={styles.scannerTextContainer}>
          <Text style={styles.scannerText}>Scan the QR Code on your device</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={[styles.header, { marginTop: height * 0.05 }]}>
          <Wifi size={width > 400 ? 40 : 30} color={Colors.primary} />
          <Text style={[styles.title, { fontSize: width > 400 ? 28 : 24 }]}>
            Connect New Device
          </Text>
          <Text style={styles.subtitle}>
            Enter the unique Device ID found on your Shivortex monitor.
          </Text>
        </View>

        <View style={styles.inputContainer}>
          <View style={styles.inputWrapper}>
            <Cpu size={20} color={Colors.textDim} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Ex: SHV-2024-XXXX"
              placeholderTextColor={Colors.textDim}
              value={deviceIdInput}
              onChangeText={setDeviceIdInput}
              autoCapitalize="characters"
            />
          </View>

          <TouchableOpacity
            style={[styles.addButton, !deviceIdInput && styles.disabledButton]}
            onPress={() => handleAddDevice()}
            disabled={loading || !deviceIdInput}
          >
            <LinearGradient
              colors={
                !deviceIdInput
                  ? [Colors.surfaceLight, Colors.surfaceLight]
                  : Colors.gradient
              }
              style={styles.btnGradient}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Plus
                    size={20}
                    color={!deviceIdInput ? Colors.textDim : "#000"}
                  />
                  <Text
                    style={[
                      styles.addButtonText,
                      { color: !deviceIdInput ? Colors.textDim : "#000" },
                    ]}
                  >
                    Register Device
                  </Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>

        <View style={styles.divider}>
          <View style={styles.line} />
          <Text style={styles.dividerText}>OR</Text>
          <View style={styles.line} />
        </View>

        <TouchableOpacity style={styles.qrButton} onPress={startScan}>
          <Camera size={24} color={Colors.text} />
          <Text style={styles.qrButtonText}>Scan QR Code</Text>
        </TouchableOpacity>

        {(ownedDevices.length > 0 || sharedDevices.length > 0) && (
          <View style={styles.managementSection}>
            <View style={styles.sectionHeader}>
              <Shield size={20} color={Colors.primary} />
              <Text style={styles.sectionTitle}>Manage Connected Devices</Text>
            </View>

            {ownedDevices.map((device) => (
              <View key={device.deviceId} style={styles.deviceItem}>
                <View style={styles.deviceInfo}>
                  <Cpu size={18} color={Colors.primary} />
                  <View style={styles.deviceTextContent}>
                    <Text style={styles.deviceIdLabel}>{device.deviceId}</Text>
                    <Text style={styles.deviceRoleLabel}>Owner</Text>
                  </View>
                </View>
                <TouchableOpacity
                  style={styles.unlinkButton}
                  onPress={() => disownDevice(device.deviceId)}
                >
                  <Trash2 size={18} color="#fff" />
                  <Text style={styles.buttonLabel}>Unlink</Text>
                </TouchableOpacity>
              </View>
            ))}

            {sharedDevices.map((device) => (
              <View key={device.deviceId} style={styles.deviceItem}>
                <View style={styles.deviceInfo}>
                  <Cpu size={18} color={Colors.secondary} />
                  <View style={styles.deviceTextContent}>
                    <Text style={styles.deviceIdLabel}>{device.deviceId}</Text>
                    <Text style={styles.deviceRoleLabel}>Member</Text>
                  </View>
                </View>
                <TouchableOpacity
                  style={styles.leaveButton}
                  onPress={() => leaveSharedDevice(device.deviceId)}
                >
                  <LogOut size={18} color="#fff" />
                  <Text style={styles.buttonLabel}>Leave</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        <View style={[styles.infoCard, { marginTop: 40 }]}>
          <Text style={styles.infoTitle}>Where to find the ID?</Text>
          <Text style={styles.infoText}>
            {"Look for a sticker on the back or bottom of your device. It starts with \"SHV-\"."}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    padding: 24,
  },
  header: {
    alignItems: "center",
    marginBottom: 40,
  },
  title: {
    fontWeight: "900",
    color: Colors.text,
    marginTop: 15,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 15,
    color: Colors.textDim,
    textAlign: "center",
    marginTop: 10,
    lineHeight: 22,
    paddingHorizontal: 10,
  },
  ownedDevicesContainer: {
    marginTop: 20,
  },
  ownedDevicesTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: Colors.text,
    marginBottom: 10,
  },
  ownedDeviceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: Colors.surface,
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
  },
  ownedDeviceText: {
    color: Colors.text,
    fontSize: 16,
  },
  disownButton: {
    backgroundColor: Colors.error,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 5,
  },
  disownButtonText: {
    color: "#fff",
    fontWeight: "bold",
  },
  inputContainer: {
    width: "100%",
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surface,
    borderRadius: 16,
    paddingHorizontal: 15,
    height: 60,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 20,
  },
  inputIcon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    color: Colors.text,
    fontSize: 16,
    fontWeight: "600",
  },
  addButton: {
    height: 60,
    borderRadius: 16,
    overflow: "hidden",
  },
  btnGradient: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  addButtonText: {
    fontWeight: "800",
    fontSize: 16,
    marginLeft: 10,
  },
  disabledButton: {
    opacity: 0.6,
  },
  divider: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 30,
  },
  line: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.border,
  },
  dividerText: {
    color: Colors.textDim,
    paddingHorizontal: 15,
    fontWeight: "700",
    fontSize: 12,
  },
  qrButton: {
    height: 60,
    borderRadius: 16,
    backgroundColor: Colors.surface,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  qrButtonText: {
    color: Colors.text,
    fontWeight: "700",
    fontSize: 16,
    marginLeft: 12,
  },
  infoCard: {
    marginTop: "auto",
    backgroundColor: Colors.surfaceLight,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.primary + "22",
  },
  infoTitle: {
    color: Colors.primary,
    fontWeight: "800",
    fontSize: 14,
    marginBottom: 5,
  },
  infoText: {
    color: Colors.textDim,
    fontSize: 13,
    lineHeight: 18,
  },
  successContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  successTitle: {
    fontSize: 26,
    fontWeight: "900",
    color: Colors.text,
    marginTop: 25,
  },
  successText: {
    fontSize: 16,
    color: Colors.textDim,
    textAlign: "center",
    marginTop: 10,
    marginBottom: 40,
    lineHeight: 24,
  },
  doneButton: {
    width: "100%",
    height: 60,
    borderRadius: 16,
    overflow: "hidden",
  },
  doneButtonText: {
    color: "#000",
    fontWeight: "800",
    fontSize: 16,
  },
  scannerContainer: {
    flex: 1,
    backgroundColor: "#000",
  },
  closeScanner: {
    position: "absolute",
    top: 50,
    right: 30,
    zIndex: 10,
    backgroundColor: "rgba(0,0,0,0.5)",
    padding: 10,
    borderRadius: 25,
  },
  scannerTextContainer: {
    position: "absolute",
    bottom: 100,
    width: "100%",
    alignItems: "center",
  },
  scannerText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  unfocusedContainer: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
  },
  focusedRow: {
    flexDirection: "row",
    height: 250,
  },
  focusedContainer: {
    width: 250,
    borderWidth: 2,
    borderColor: Colors.primary,
    backgroundColor: "transparent",
    borderRadius: 20,
  },
  managementSection: {
    marginTop: 40,
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
    paddingHorizontal: 5,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: Colors.text,
    marginLeft: 10,
  },
  deviceItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: Colors.surface,
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  deviceInfo: {
    flexDirection: "row",
    alignItems: "center",
  },
  deviceTextContent: {
    marginLeft: 12,
  },
  deviceIdLabel: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: "700",
  },
  deviceRoleLabel: {
    color: Colors.textDim,
    fontSize: 11,
    fontWeight: "600",
    textTransform: "uppercase",
    marginTop: 2,
  },
  unlinkButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.error,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  leaveButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.textDim,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  buttonLabel: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "700",
    marginLeft: 6,
  },
});


