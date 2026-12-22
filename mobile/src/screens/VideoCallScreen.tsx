import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  BackHandler,
  Platform,
  PermissionsAndroid,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import {
  createAgoraRtcEngine,
  IRtcEngine,
  ChannelProfileType,
  ClientRoleType,
  VideoSourceType,
  RtcSurfaceView,
  IRtcEngineEventHandler,
  QualityType,
} from 'react-native-agora';
import {
  X,
  Video,
  AlertCircle,
  FileText,
  Stethoscope,
  Clock,
  MicOff,
  Mic,
  VideoOff,
  SwitchCamera,
  Paperclip,
  MessageCircle,
  Send,
  ClipboardPlus,
  SignalHigh,
  SignalMedium,
  SignalLow,
  SignalZero,
} from 'lucide-react-native';
import { COLORS } from '../theme/colors';
import { FONT_BODY_BOLD } from '../theme/typography';
import { leaveConsultation, uploadConsultationDocument, sendConsultationChatMessage, fetchConsultationChatMessages, ConsultationChatMessageResponse } from '../api/consultations';
import { uploadDoctorConsultationDocument, sendDoctorConsultationChatMessage, fetchDoctorConsultationChatMessages, createHealthRecord } from '../api/doctor';
import { fetchPetHealthRecords, HealthRecord } from '../api/pets';
import { useResponsive } from '../hooks/useResponsive';
import { useAuthStore } from '../store/authStore';
import { getCustomerTabScreenName } from '../navigation/customerTabTarget';
import { BASE_URL } from '../api/client';

// Agora reports quality on a 1 (excellent) - 6 (down) scale; Unknown/Detecting/
// Unsupported fall outside that and are left out so the icon only appears once
// a real reading exists.
const NETWORK_QUALITY_META: Partial<Record<QualityType, { Icon: typeof SignalHigh; color: string }>> = {
  [QualityType.QualityExcellent]: { Icon: SignalHigh, color: '#4ADE80' },
  [QualityType.QualityGood]: { Icon: SignalHigh, color: '#4ADE80' },
  [QualityType.QualityPoor]: { Icon: SignalMedium, color: '#FBBF24' },
  [QualityType.QualityBad]: { Icon: SignalLow, color: '#F87171' },
  [QualityType.QualityVbad]: { Icon: SignalLow, color: '#F87171' },
  [QualityType.QualityDown]: { Icon: SignalZero, color: '#F87171' },
};

interface VideoCallRouteParams {
  consultationId?: number;
  agoraAppId?: string;
  agoraToken?: string;
  channelName?: string;
  uid?: number;
  petId?: number;
  petName?: string;
  isDoctor?: boolean;
}

export default function VideoCallScreen({ navigation, route }: any) {
  const { consultationId, agoraAppId, agoraToken, channelName, uid, petId, petName, isDoctor }: VideoCallRouteParams =
    route?.params || {};
  const accessToken = useAuthStore((state) => state.accessToken);
  const currentUserId = useAuthStore((state) => state.user?.id);
  const currentUserRole = useAuthStore((state) => state.user?.role);
  const { isTablet, width } = useResponsive();
  // Caps the health-history panel to a comfortable width on tablet instead
  // of a bottom sheet stretched edge-to-edge — the video call stays visible
  // (and interactive) on both sides rather than being fully obscured.
  const historyPanelMaxWidth = 480;
  const historyPanelSideInset = isTablet ? Math.max(0, (width - historyPanelMaxWidth) / 2) : 0;
  const hasSentLeaveTelemetry = useRef(false);
  const engineRef = useRef<IRtcEngine | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [permissionsReady, setPermissionsReady] = useState(Platform.OS !== 'android');
  const [joined, setJoined] = useState(false);
  const [remoteUid, setRemoteUid] = useState<number | null>(null);
  const [micMuted, setMicMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [historyRecords, setHistoryRecords] = useState<HealthRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatMessages, setChatMessages] = useState<ConsultationChatMessageResponse[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoaded, setChatLoaded] = useState(false);
  const [loadingChat, setLoadingChat] = useState(false);
  const [hasUnreadChat, setHasUnreadChat] = useState(false);
  const [sendingChat, setSendingChat] = useState(false);
  const chatWsRef = useRef<WebSocket | null>(null);
  const chatScrollRef = useRef<ScrollView | null>(null);
  const [networkQuality, setNetworkQuality] = useState<QualityType | null>(null);
  const [showDiagnosis, setShowDiagnosis] = useState(false);
  const [diagnosisText, setDiagnosisText] = useState('');
  const [diagnosisNotes, setDiagnosisNotes] = useState('');
  const [savingDiagnosis, setSavingDiagnosis] = useState(false);

  // Lets the doctor jot down the diagnosis while it's fresh, without leaving
  // the call to do it afterward on DoctorConsultationDetailScreen.
  const handleSaveDiagnosis = useCallback(async () => {
    if (!petId || !diagnosisText.trim() || savingDiagnosis) return;
    setSavingDiagnosis(true);
    try {
      await createHealthRecord(petId, {
        record_type: 'diagnosis',
        description: diagnosisText.trim(),
        notes: diagnosisNotes.trim() || undefined,
      });
      setDiagnosisText('');
      setDiagnosisNotes('');
      setShowDiagnosis(false);
      Alert.alert('Saved', `Added to ${petName || "this pet's"} health history.`);
    } catch {
      Alert.alert('Not Saved', 'Could not save this health record. Please try again.');
    } finally {
      setSavingDiagnosis(false);
    }
  }, [petId, petName, diagnosisText, diagnosisNotes, savingDiagnosis]);

  const handleOpenHistory = useCallback(async () => {
    setShowHistory(true);
    setShowChat(false);
    setShowDiagnosis(false);
    if (historyLoaded || !petId) return;
    setLoadingHistory(true);
    try {
      const res = await fetchPetHealthRecords(petId);
      setHistoryRecords(res.records || []);
      setHistoryLoaded(true);
    } catch {
      // Leave the panel showing its empty state; not worth interrupting the call for this
    } finally {
      setLoadingHistory(false);
    }
  }, [petId, historyLoaded]);

  // Chat is only available while this screen is open — the socket connects on
  // mount and is torn down on unmount, same as the Agora engine below.
  useEffect(() => {
    if (!accessToken || !consultationId) return;
    let ws: WebSocket | null = null;
    let isMounted = true;

    try {
      const wsUrl = `${BASE_URL.replace(/^http/, 'ws')}/notifications/ws`;
      ws = new WebSocket(wsUrl);
      ws.onopen = () => {
        try {
          ws?.send(JSON.stringify({ type: 'auth', token: accessToken }));
        } catch {}
      };
      ws.onmessage = (event) => {
        if (!isMounted) return;
        try {
          const payload = JSON.parse(event.data);
          if (payload?.type !== 'consultation_chat' || payload?.consultation_id !== consultationId) return;
          setChatMessages((prev) => [
            ...prev,
            {
              id: payload.id,
              consultation_id: payload.consultation_id,
              sender_user_id: payload.sender_user_id,
              sender_role: payload.sender_role,
              message: payload.message,
              created_at: payload.created_at,
            },
          ]);
          setShowChat((currentlyOpen) => {
            if (!currentlyOpen) setHasUnreadChat(true);
            return currentlyOpen;
          });
        } catch {}
      };
    } catch {}

    chatWsRef.current = ws;
    return () => {
      isMounted = false;
      chatWsRef.current = null;
      if (ws) {
        try {
          ws.close();
        } catch {}
      }
    };
  }, [accessToken, consultationId]);

  const handleOpenChat = useCallback(async () => {
    setShowChat(true);
    setHasUnreadChat(false);
    setShowHistory(false);
    setShowDiagnosis(false);
    if (chatLoaded || !consultationId) return;
    setLoadingChat(true);
    try {
      const messages = isDoctor
        ? await fetchDoctorConsultationChatMessages(consultationId)
        : await fetchConsultationChatMessages(consultationId);
      setChatMessages(messages);
      setChatLoaded(true);
    } catch {
      // Leave the panel showing its empty state; not worth interrupting the call for this
    } finally {
      setLoadingChat(false);
    }
  }, [consultationId, isDoctor, chatLoaded]);

  const handleSendChat = useCallback(async () => {
    const text = chatInput.trim();
    if (!text || !consultationId || sendingChat) return;
    setSendingChat(true);
    setChatInput('');
    try {
      const sent = isDoctor
        ? await sendDoctorConsultationChatMessage(consultationId, text)
        : await sendConsultationChatMessage(consultationId, text);
      setChatMessages((prev) => [...prev, sent]);
    } catch {
      Alert.alert('Message Not Sent', 'Could not send your message. Please try again.');
      setChatInput(text);
    } finally {
      setSendingChat(false);
    }
  }, [chatInput, consultationId, isDoctor, sendingChat]);

  const handleUploadDocument = useCallback(() => {
    if (!consultationId || uploading) return;
    Alert.alert('Upload Document', 'Share a prescription or lab report', [
      {
        text: 'Choose Photo',
        onPress: async () => {
          try {
            const res = await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ['images'],
              quality: 0.85,
            });
            if (res.canceled || !res.assets[0]) return;
            const asset = res.assets[0];
            setUploading(true);
            const doc = {
              uri: asset.uri,
              name: asset.fileName || `document-${Date.now()}.jpg`,
              type: asset.mimeType || 'image/jpeg',
            };
            if (isDoctor) {
              await uploadDoctorConsultationDocument(consultationId, doc);
            } else {
              await uploadConsultationDocument(consultationId, doc);
            }
            Alert.alert('Uploaded', 'Your document was shared with the consultation.');
          } catch {
            Alert.alert('Upload Failed', 'Could not upload your document. Please try again.');
          } finally {
            setUploading(false);
          }
        },
      },
      {
        text: 'Choose PDF',
        onPress: async () => {
          try {
            const res = await DocumentPicker.getDocumentAsync({ type: ['application/pdf'] });
            if (res.canceled || !res.assets[0]) return;
            const asset = res.assets[0];
            setUploading(true);
            const doc = {
              uri: asset.uri,
              name: asset.name || `document-${Date.now()}.pdf`,
              type: asset.mimeType || 'application/pdf',
            };
            if (isDoctor) {
              await uploadDoctorConsultationDocument(consultationId, doc);
            } else {
              await uploadConsultationDocument(consultationId, doc);
            }
            Alert.alert('Uploaded', 'Your document was shared with the consultation.');
          } catch {
            Alert.alert('Upload Failed', 'Could not upload your document. Please try again.');
          } finally {
            setUploading(false);
          }
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }, [consultationId, isDoctor, uploading]);

  // Android requires the app to hold CAMERA/RECORD_AUDIO at the OS level before
  // Agora's engine can open either device.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    (async () => {
      try {
        await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.CAMERA,
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        ]);
      } catch {
        // Fall through and let the engine surface a clear error via onError itself
      } finally {
        setPermissionsReady(true);
      }
    })();
  }, []);

  const handleLeave = useCallback(() => {
    if (!hasSentLeaveTelemetry.current && consultationId) {
      hasSentLeaveTelemetry.current = true;
      leaveConsultation(consultationId).catch(() => {
        // Best-effort telemetry only; never block the user from leaving the call
      });
    }
    if (navigation?.canGoBack?.()) {
      navigation.goBack();
    } else {
      navigation?.navigate(getCustomerTabScreenName(currentUserRole), { screen: 'Consult' });
    }
  }, [navigation, consultationId, currentUserRole]);

  // Hardware back button on Android should leave the call cleanly, not exit the app
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      handleLeave();
      return true;
    });
    return () => subscription.remove();
  }, [handleLeave]);

  // Set up the Agora engine, join the channel, and tear both down on unmount.
  // The token is already scoped to this exact channelName server-side (see
  // app/core/agora_token.py), so there's no separate domain/host lock-in needed
  // the way the old Jitsi WebView required.
  useEffect(() => {
    if (!permissionsReady || !agoraAppId || !agoraToken || !channelName || uid == null) return;

    const engine = createAgoraRtcEngine();
    engineRef.current = engine;

    // Resolved by onLeaveChannel below, so cleanup can wait for a clean leave
    // before releasing the engine (see the comment on the cleanup itself).
    let resolveLeft: (() => void) | null = null;
    const leftChannel = new Promise<void>((resolve) => {
      resolveLeft = resolve;
    });

    const eventHandler: IRtcEngineEventHandler = {
      onJoinChannelSuccess: () => setJoined(true),
      onUserJoined: (_connection, remoteJoinedUid) => setRemoteUid(remoteJoinedUid),
      onUserOffline: (_connection, remoteLeftUid) => {
        setRemoteUid((current) => (current === remoteLeftUid ? null : current));
      },
      onLeaveChannel: () => resolveLeft?.(),
      onNetworkQuality: (_connection, remoteUid, txQuality, rxQuality) => {
        if (remoteUid !== 0) return; // 0 = the local user's own uplink/downlink
        setNetworkQuality(Math.max(txQuality, rxQuality));
      },
      onError: () => setLoadError(true),
    };

    engine.initialize({
      appId: agoraAppId,
      channelProfile: ChannelProfileType.ChannelProfileCommunication,
    });
    engine.registerEventHandler(eventHandler);
    engine.enableVideo();
    engine.startPreview();
    engine.joinChannel(agoraToken, channelName, uid, {
      channelProfile: ChannelProfileType.ChannelProfileCommunication,
      clientRoleType: ClientRoleType.ClientRoleBroadcaster,
      publishMicrophoneTrack: true,
      publishCameraTrack: true,
      autoSubscribeAudio: true,
      autoSubscribeVideo: true,
    });

    return () => {
      engine.leaveChannel();
      // Agora's docs are explicit: calling release() right after leaveChannel()
      // means onLeaveChannel never fires, and the SDK doesn't finish telling
      // Agora's server this session left. A doctor who quickly rejoins the same
      // channel/uid (both deterministic per consultation) can then race that
      // server-side stale-session cleanup and fail to properly reconnect with
      // the other participant. Give the clean leave a moment to land first.
      Promise.race([leftChannel, new Promise((resolve) => setTimeout(resolve, 1200))]).then(() => {
        engine.unregisterEventHandler(eventHandler);
        engine.release();
      });
      engineRef.current = null;
    };
  }, [permissionsReady, agoraAppId, agoraToken, channelName, uid]);

  const toggleMic = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const next = !micMuted;
    engine.muteLocalAudioStream(next);
    setMicMuted(next);
  }, [micMuted]);

  const toggleCamera = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const next = !cameraOff;
    engine.muteLocalVideoStream(next);
    setCameraOff(next);
  }, [cameraOff]);

  const switchCamera = useCallback(() => {
    engineRef.current?.switchCamera();
  }, []);

  const qualityMeta = networkQuality != null ? NETWORK_QUALITY_META[networkQuality] : undefined;

  const handleOpenDiagnosis = useCallback(() => {
    setShowDiagnosis(true);
    setShowHistory(false);
    setShowChat(false);
  }, []);

  if (!agoraAppId || !agoraToken || !channelName || uid == null) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.errorContainer}>
          <AlertCircle size={32} color="#F87171" />
          <Text style={styles.errorTitle}>Meeting Link Unavailable</Text>
          <Text style={styles.errorSub}>
            This consultation's video link could not be loaded. Please go back and try joining again.
          </Text>
          <TouchableOpacity style={styles.errorBackBtn} onPress={handleLeave} activeOpacity={0.85}>
            <Text style={styles.errorBackBtnText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.headerSafeArea} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={handleLeave}
            style={styles.closeBtn}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <X size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={styles.headerTitleRow}>
            <Video size={15} color="#A7F3D0" />
            <Text style={styles.headerTitle}>Video Consultation</Text>
            {qualityMeta && <qualityMeta.Icon size={14} color={qualityMeta.color} />}
          </View>
          {petId ? (
            <TouchableOpacity
              onPress={handleOpenHistory}
              style={styles.closeBtn}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <FileText size={18} color="#FFFFFF" />
            </TouchableOpacity>
          ) : (
            <View style={styles.headerSpacer} />
          )}
        </View>
      </SafeAreaView>

      {loadError ? (
        <View style={styles.errorContainer}>
          <AlertCircle size={32} color="#F87171" />
          <Text style={styles.errorTitle}>Connection Problem</Text>
          <Text style={styles.errorSub}>
            Could not connect to the video consultation. Please check your internet connection and try again.
          </Text>
          <TouchableOpacity
            style={styles.errorBackBtn}
            onPress={handleLeave}
            activeOpacity={0.85}
          >
            <Text style={styles.errorBackBtnText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      ) : !permissionsReady || !joined ? (
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color={COLORS.coffee} />
          <Text style={styles.loaderText}>
            {!permissionsReady
              ? 'Requesting camera & microphone access...'
              : 'Connecting to your veterinary consultation...'}
          </Text>
        </View>
      ) : (
        <View style={styles.videoArea}>
          {remoteUid != null ? (
            <RtcSurfaceView
              style={styles.remoteVideo}
              canvas={{ uid: remoteUid, sourceType: VideoSourceType.VideoSourceRemote }}
            />
          ) : (
            <View style={styles.waitingContainer}>
              <ActivityIndicator size="large" color={COLORS.coffee} />
              <Text style={styles.loaderText}>Waiting for the other participant to join...</Text>
            </View>
          )}

          {!cameraOff && (
            <View style={styles.localVideoPip}>
              <RtcSurfaceView
                style={styles.localVideoInner}
                canvas={{ uid: 0, sourceType: VideoSourceType.VideoSourceCamera }}
              />
            </View>
          )}

          <View style={styles.callControls}>
            <TouchableOpacity
              style={[styles.controlBtn, micMuted && styles.controlBtnActive]}
              onPress={toggleMic}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              {micMuted ? <MicOff size={20} color="#FFFFFF" /> : <Mic size={20} color="#FFFFFF" />}
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.controlBtn, cameraOff && styles.controlBtnActive]}
              onPress={toggleCamera}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              {cameraOff ? <VideoOff size={20} color="#FFFFFF" /> : <Video size={20} color="#FFFFFF" />}
            </TouchableOpacity>
            {!cameraOff && (
              <TouchableOpacity
                style={styles.controlBtn}
                onPress={switchCamera}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityRole="button"
                accessibilityLabel="Switch between front and back camera"
              >
                <SwitchCamera size={20} color="#FFFFFF" />
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.controlBtn}
              onPress={handleUploadDocument}
              disabled={uploading}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel="Upload a prescription or lab report"
            >
              {uploading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Paperclip size={20} color="#FFFFFF" />
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.controlBtn}
              onPress={handleOpenChat}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel="Open consultation chat"
            >
              <MessageCircle size={20} color="#FFFFFF" />
              {hasUnreadChat && <View style={styles.unreadDot} />}
            </TouchableOpacity>
            {isDoctor && petId && (
              <TouchableOpacity
                style={styles.controlBtn}
                onPress={handleOpenDiagnosis}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityRole="button"
                accessibilityLabel="Add diagnosis to this pet's health record"
              >
                <ClipboardPlus size={20} color="#FFFFFF" />
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {/* Pet Health History Panel — an overlay, not a separate screen, so the call stays connected underneath */}
      {showHistory && (
        <View
          style={[
            styles.historyPanel,
            { left: historyPanelSideInset, right: historyPanelSideInset },
          ]}
        >
          <View style={styles.historyHeader}>
            <View style={styles.historyHeaderTitleRow}>
              <Stethoscope size={16} color={COLORS.coffee} />
              <Text style={styles.historyHeaderTitle}>
                {petName ? `${petName}'s Health History` : 'Pet Health History'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setShowHistory(false)}
              style={styles.historyCloseBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <X size={18} color={COLORS.textCoffee} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.historyScroll}
            contentContainerStyle={styles.historyScrollContent}
            showsVerticalScrollIndicator={false}
          >
            {loadingHistory ? (
              <View style={styles.historyLoadingBox}>
                <ActivityIndicator size="small" color={COLORS.coffee} />
                <Text style={styles.historyLoadingText}>Loading past records...</Text>
              </View>
            ) : historyRecords.length === 0 ? (
              <View style={styles.historyEmptyBox}>
                <FileText size={28} color={COLORS.textLight} />
                <Text style={styles.historyEmptyText}>
                  No previous health records for this pet yet.
                </Text>
              </View>
            ) : (
              historyRecords.map((record) => (
                <View key={record.id} style={styles.historyRecordCard}>
                  <View style={styles.historyRecordHeaderRow}>
                    <Text style={styles.historyRecordTitle}>{record.title}</Text>
                    <View style={styles.historyRecordDateRow}>
                      <Clock size={11} color={COLORS.textLight} />
                      <Text style={styles.historyRecordDate}>
                        {new Date(record.created_at).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </Text>
                    </View>
                  </View>
                  {record.diagnosis && (
                    <Text style={styles.historyRecordLine}>
                      <Text style={styles.historyRecordLabel}>Diagnosis: </Text>
                      {record.diagnosis}
                    </Text>
                  )}
                  {record.treatment && (
                    <Text style={styles.historyRecordLine}>
                      <Text style={styles.historyRecordLabel}>Treatment: </Text>
                      {record.treatment}
                    </Text>
                  )}
                  {record.medications && (
                    <Text style={styles.historyRecordLine}>
                      <Text style={styles.historyRecordLabel}>Medications: </Text>
                      {record.medications}
                    </Text>
                  )}
                  {record.notes && (
                    <Text style={styles.historyRecordLine}>
                      <Text style={styles.historyRecordLabel}>Notes: </Text>
                      {record.notes}
                    </Text>
                  )}
                </View>
              ))
            )}

            <View style={styles.historyFooterNote}>
              <Text style={styles.historyFooterNoteText}>
                Any diagnosis or prescription the doctor adds for this consultation will appear
                here and in {petName || "your pet's"} Health Diary after your call.
              </Text>
            </View>
          </ScrollView>
        </View>
      )}

      {/* In-call chat — only available while this screen is open, same as the call itself */}
      {showChat && (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[styles.chatPanel, { left: historyPanelSideInset, right: historyPanelSideInset }]}
        >
          <View style={styles.historyHeader}>
            <View style={styles.historyHeaderTitleRow}>
              <MessageCircle size={16} color={COLORS.coffee} />
              <Text style={styles.historyHeaderTitle}>Chat</Text>
            </View>
            <TouchableOpacity
              onPress={() => setShowChat(false)}
              style={styles.historyCloseBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <X size={18} color={COLORS.textCoffee} />
            </TouchableOpacity>
          </View>

          <ScrollView
            ref={chatScrollRef}
            style={styles.historyScroll}
            contentContainerStyle={styles.chatScrollContent}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => chatScrollRef.current?.scrollToEnd({ animated: true })}
          >
            {loadingChat ? (
              <View style={styles.historyLoadingBox}>
                <ActivityIndicator size="small" color={COLORS.coffee} />
                <Text style={styles.historyLoadingText}>Loading chat...</Text>
              </View>
            ) : chatMessages.length === 0 ? (
              <View style={styles.historyEmptyBox}>
                <MessageCircle size={28} color={COLORS.textLight} />
                <Text style={styles.historyEmptyText}>
                  No messages yet. Say hello to get started.
                </Text>
              </View>
            ) : (
              chatMessages.map((msg) => {
                const isMine = msg.sender_user_id === currentUserId;
                return (
                  <View
                    key={msg.id}
                    style={[styles.chatBubbleRow, isMine && styles.chatBubbleRowMine]}
                  >
                    <View style={[styles.chatBubble, isMine && styles.chatBubbleMine]}>
                      <Text style={[styles.chatBubbleText, isMine && styles.chatBubbleTextMine]}>
                        {msg.message}
                      </Text>
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>

          <View style={styles.chatInputRow}>
            <TextInput
              style={styles.chatInput}
              value={chatInput}
              onChangeText={setChatInput}
              placeholder="Type a message..."
              placeholderTextColor={COLORS.textLight}
              multiline
            />
            <TouchableOpacity
              style={styles.chatSendBtn}
              onPress={handleSendChat}
              disabled={sendingChat || !chatInput.trim()}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Send size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      )}

      {/* Doctor-only: jot the diagnosis down while it's fresh, instead of after the call ends */}
      {showDiagnosis && (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[styles.chatPanel, { left: historyPanelSideInset, right: historyPanelSideInset }]}
        >
          <View style={styles.historyHeader}>
            <View style={styles.historyHeaderTitleRow}>
              <ClipboardPlus size={16} color={COLORS.coffee} />
              <Text style={styles.historyHeaderTitle}>Add Diagnosis</Text>
            </View>
            <TouchableOpacity
              onPress={() => setShowDiagnosis(false)}
              style={styles.historyCloseBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <X size={18} color={COLORS.textCoffee} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.historyScroll}
            contentContainerStyle={styles.diagnosisScrollContent}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.diagnosisLabel}>Diagnosis</Text>
            <TextInput
              style={styles.diagnosisInput}
              value={diagnosisText}
              onChangeText={setDiagnosisText}
              placeholder="What did you find during this consultation?"
              placeholderTextColor={COLORS.textLight}
              multiline
            />
            <Text style={styles.diagnosisLabel}>Notes (optional)</Text>
            <TextInput
              style={styles.diagnosisInput}
              value={diagnosisNotes}
              onChangeText={setDiagnosisNotes}
              placeholder="Treatment, medications, follow-up instructions..."
              placeholderTextColor={COLORS.textLight}
              multiline
            />
            <TouchableOpacity
              style={[styles.diagnosisSaveBtn, (!diagnosisText.trim() || savingDiagnosis) && styles.btnDisabled]}
              onPress={handleSaveDiagnosis}
              disabled={!diagnosisText.trim() || savingDiagnosis}
              accessibilityRole="button"
              accessibilityLabel="Save this diagnosis to the pet's health record"
              accessibilityState={{ disabled: !diagnosisText.trim() || savingDiagnosis, busy: savingDiagnosis }}
            >
              {savingDiagnosis ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.diagnosisSaveBtnText}>Save to Health Record</Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#17233D' },
  headerSafeArea: { backgroundColor: '#17233D' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerTitle: {
    fontSize: 14,
    fontFamily: FONT_BODY_BOLD,
    color: '#FFFFFF',
  },
  headerSpacer: { width: 36 },
  videoArea: { flex: 1, backgroundColor: '#17233D' },
  remoteVideo: { flex: 1, backgroundColor: '#17233D' },
  waitingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  localVideoPip: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 96,
    height: 136,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.3)',
    backgroundColor: '#0B1220',
  },
  localVideoInner: { flex: 1 },
  callControls: {
    position: 'absolute',
    bottom: 28,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 20,
  },
  controlBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlBtnActive: {
    backgroundColor: '#F87171',
  },
  unreadDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: COLORS.accentRed,
    borderWidth: 1.5,
    borderColor: '#17233D',
  },
  loaderContainer: {
    flex: 1,
    backgroundColor: '#17233D',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loaderText: {
    fontSize: 13,
    fontFamily: FONT_BODY_BOLD,
    color: '#D4E2D8',
    paddingHorizontal: 32,
    textAlign: 'center',
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 10,
  },
  errorTitle: {
    fontSize: 16,
    fontFamily: FONT_BODY_BOLD,
    color: '#FFFFFF',
    marginTop: 4,
  },
  errorSub: {
    fontSize: 13,
    color: '#D4E2D8',
    textAlign: 'center',
    // Caps the reading measure on tablets instead of stretching this
    // sentence across the full window width.
    maxWidth: 420,
    lineHeight: 19,
  },
  errorBackBtn: {
    marginTop: 8,
    backgroundColor: COLORS.coffee,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  errorBackBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: FONT_BODY_BOLD,
  },
  historyPanel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '72%',
    backgroundColor: COLORS.canvas,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 16,
  },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.kraftBorder,
  },
  historyHeaderTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  historyHeaderTitle: {
    fontSize: 15,
    fontFamily: FONT_BODY_BOLD,
    color: COLORS.textCoffee,
  },
  historyCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyScroll: { flex: 1 },
  historyScrollContent: { padding: 18, gap: 12, paddingBottom: 28 },
  historyLoadingBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    gap: 10,
  },
  historyLoadingText: { fontSize: 12, color: COLORS.textMuted },
  historyEmptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    gap: 10,
  },
  historyEmptyText: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    paddingHorizontal: 24,
  },
  historyRecordCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.kraftBorder,
    padding: 14,
    gap: 5,
    marginBottom: 12,
  },
  historyRecordHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  historyRecordTitle: {
    fontSize: 13,
    fontFamily: FONT_BODY_BOLD,
    color: COLORS.textCoffee,
    flexShrink: 1,
    marginRight: 8,
  },
  historyRecordDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  historyRecordDate: { fontSize: 10, color: COLORS.textLight },
  historyRecordLine: {
    fontSize: 12.5,
    color: COLORS.textCoffee,
    lineHeight: 18,
  },
  historyRecordLabel: {
    fontFamily: FONT_BODY_BOLD,
    color: COLORS.coffee,
  },
  historyFooterNote: {
    backgroundColor: '#FAF5EE',
    borderRadius: 12,
    padding: 12,
    marginTop: 4,
  },
  historyFooterNoteText: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    lineHeight: 17,
  },
  chatPanel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '55%',
    backgroundColor: COLORS.canvas,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 16,
  },
  chatScrollContent: { padding: 16, gap: 8, paddingBottom: 12 },
  chatBubbleRow: { flexDirection: 'row', justifyContent: 'flex-start' },
  chatBubbleRowMine: { justifyContent: 'flex-end' },
  chatBubble: {
    maxWidth: '78%',
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.kraftBorder,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chatBubbleMine: {
    backgroundColor: COLORS.coffee,
    borderColor: COLORS.coffee,
  },
  chatBubbleText: {
    fontSize: 13.5,
    color: COLORS.textCoffee,
    lineHeight: 18,
  },
  chatBubbleTextMine: {
    color: '#FFFFFF',
  },
  chatInputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.kraftBorder,
  },
  chatInput: {
    flex: 1,
    minHeight: 40,
    maxHeight: 100,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.kraftBorder,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 13.5,
    color: COLORS.textCoffee,
  },
  chatSendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.coffee,
    alignItems: 'center',
    justifyContent: 'center',
  },
  diagnosisScrollContent: { padding: 18, gap: 8, paddingBottom: 28 },
  diagnosisLabel: {
    fontSize: 12.5,
    fontFamily: FONT_BODY_BOLD,
    color: COLORS.textCoffee,
    marginTop: 6,
  },
  diagnosisInput: {
    minHeight: 72,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.kraftBorder,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 13.5,
    color: COLORS.textCoffee,
    textAlignVertical: 'top',
  },
  diagnosisSaveBtn: {
    marginTop: 10,
    backgroundColor: COLORS.coffee,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  diagnosisSaveBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: FONT_BODY_BOLD,
  },
  btnDisabled: {
    opacity: 0.5,
  },
});
