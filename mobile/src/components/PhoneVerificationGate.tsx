import React, { useState, useEffect, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Smartphone, MessageSquare, Clock, AlertCircle } from 'lucide-react-native';
import { parsePhoneNumberFromString } from 'libphonenumber-js';
import {
  sendWhatsAppOtp,
  verifyWhatsAppOtp,
} from '../api/auth';
import { useAuthStore } from '../store/authStore';
import { navigationRef } from '../../App';
import { PhoneNumberInput } from './PhoneNumberInput';
import { DEFAULT_COUNTRY_ISO2 } from '../constants/countries';
import { toE164, isValidForCountry, getCountry } from '../utils/phone';

import { ModalKeyboardAvoider } from './ModalKeyboardAvoider';
import { useOtpStatus } from '../hooks/useOtpStatus';
import { COLORS } from '../theme/colors';
import { FONT_BODY, FONT_BODY_BOLD, FONT_DISPLAY, LEDGER_MONO } from '../theme/typography';
// Mandatory, non-dismissible phone verification -- shown app-wide whenever
// a logged-in user's phone isn't verified yet. Google and email sign-in
// never collect/confirm a phone number themselves, so this is the one
// place that happens, before anything else in the app is usable. Doesn't
// apply to guests (isGuest / user === null); browsing without an account
// is unaffected. No onClose prop on purpose -- the only way out besides
// verifying is the explicit "Sign Out" action at the bottom.
export function PhoneVerificationGate() {
  const { user, updateUser, logout } = useAuthStore();

  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [country, setCountry] = useState(DEFAULT_COUNTRY_ISO2);
  const [phoneDigits, setPhoneDigits] = useState('');
  const [verificationChannel, setVerificationChannel] = useState<'whatsapp' | 'sms'>('whatsapp');
  const [codesLeft, setCodesLeft] = useState<{ left: number; limit: number } | null>(null);
  const [verificationCode, setVerificationCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cooldownCountdown, setCooldownCountdown] = useState(0);

  const timerRef = useRef<any>(null);

  const shouldShow = !!user && user.is_phone_verified === false;
  const otpStatus = useOtpStatus(isValidForCountry(country, phoneDigits) ? toE164(country, phoneDigits) : null, shouldShow && step === 'phone');
  const resumeCode = () => {
    if (!otpStatus) return;
    setCodesLeft({ left: otpStatus.attempts_remaining, limit: otpStatus.attempts_limit });
    setCooldownCountdown(otpStatus.cooldown_seconds);
    setStep('otp');
  };

  // This component stays mounted for the whole session and only hides itself, so without a reset its
  // state (code screen, previous number, typed code, errors) survives a logout and the NEXT account
  // opens on the code screen showing the previous person's number. Start clean for every account.
  const accountKey = `${user?.id ?? 'none'}:${user?.is_phone_verified ? 'verified' : 'pending'}`;
  useEffect(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    setStep('phone');
    setCountry(DEFAULT_COUNTRY_ISO2);
    setPhoneDigits('');
    setVerificationChannel('whatsapp');
    setCodesLeft(null);
    setVerificationCode('');
    setIsLoading(false);
    setErrorMsg(null);
    setCooldownCountdown(0);
  }, [accountKey]);

  // Back from the code screen to the number box, so a wrong number can be corrected.
  const handleChangeNumber = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setStep('phone');
    setVerificationCode('');
    setErrorMsg(null);
    setCooldownCountdown(0);
  };

  useEffect(() => {
    // Parses with libphonenumber-js so both the country AND the national
    // number are detected correctly, rather than assuming India and just
    // chopping off the last 10 digits (which broke for any non-Indian
    // number, and even for Indian numbers stored without a "+" -- see the
    // double-91 bug this replaced).
    if (!shouldShow || !user?.phone) return;
    const parsed = parsePhoneNumberFromString(/^\d{11,}$/.test(user.phone) ? `+${user.phone}` : user.phone, DEFAULT_COUNTRY_ISO2 as any);
    if (parsed && parsed.country) {
      setCountry(parsed.country);
      setPhoneDigits(parsed.nationalNumber);
    } else {
      const digitsOnly = user.phone.replace(/\D/g, '');
      setPhoneDigits(digitsOnly.slice(-10));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldShow, accountKey]);

  useEffect(() => {
    if (cooldownCountdown > 0) {
      timerRef.current = setInterval(() => {
        setCooldownCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [cooldownCountdown]);

  if (!shouldShow) return null;

  const fullPhoneNumber = toE164(country, phoneDigits);

  const handleContinueFromPhone = () => {
    if (!isValidForCountry(country, phoneDigits)) {
      setErrorMsg(`Please enter a valid phone number for ${getCountry(country).name}.`);
      return;
    }
    setErrorMsg(null);
    handleSendOtp();
  };

  const handleSendOtp = async (channel: 'whatsapp' | 'sms' = 'whatsapp') => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const result = await sendWhatsAppOtp(fullPhoneNumber, channel);
      setVerificationChannel(result.channel === 'sms' ? 'sms' : 'whatsapp');
      if (result.attempts_remaining !== undefined && result.attempts_limit !== undefined) {
        setCodesLeft({ left: result.attempts_remaining, limit: result.attempts_limit });
      }
      setStep('otp');
      setCooldownCountdown(60);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.detail || "Couldn't send the code. Please try again in a moment.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!verificationCode || verificationCode.length < 6) {
      setErrorMsg('Please enter the complete 6-digit OTP code.');
      return;
    }
    setIsLoading(true);
    setErrorMsg(null);

    try {
      const updatedUser = await verifyWhatsAppOtp(fullPhoneNumber, verificationCode);
      await updateUser(updatedUser);
      // Once verification is done, always land on Home -- this gate opens
      // right at app start (before the user has navigated anywhere real),
      // so there's no "where they were trying to go" to return to.
      if (navigationRef.isReady()) {
        navigationRef.navigate('MainTabs' as never);
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.detail || err.message || 'Incorrect OTP code. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal visible animationType="fade" onRequestClose={() => {}}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
        <ModalKeyboardAvoider style={styles.flexFill}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.header}>
              <View style={styles.stepIcon} accessible={false}>
                {step === 'phone' ? (
                  <Smartphone size={24} color={COLORS.sageTintText} />
                ) : (
                  <MessageSquare size={24} color={COLORS.sageTintText} />
                )}
              </View>
              <Text accessibilityRole="header" style={styles.title}>
                {step === 'phone' ? 'Verify your phone number' : 'Enter your verification code'}
              </Text>
              {step === 'phone' && (
                <Text style={styles.subtitle}>
                  Verify your number for order updates, delivery coordination, and account security.
                </Text>
              )}
            </View>

            {errorMsg && (
              <View style={styles.errorBanner} accessibilityRole="alert" accessibilityLiveRegion="polite">
                <AlertCircle size={18} color={COLORS.accentRedTintText} />
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            )}

            {step === 'phone' ? (
              <View style={styles.body}>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Phone number</Text>
                  <PhoneNumberInput
                    country={country}
                    onCountryChange={setCountry}
                    nationalNumber={phoneDigits}
                    onNationalNumberChange={setPhoneDigits}
                    placeholder="0000000000"
                  />
                </View>

                {otpStatus && (
                  <View>
                    <Text style={styles.attemptsText}>
                      {otpStatus.attempts_remaining > 0
                        ? `Codes left this hour: ${otpStatus.attempts_remaining} OF ${otpStatus.attempts_limit}`
                        : `No more codes this hour. Try again in about ${Math.max(1, Math.ceil(otpStatus.retry_after_seconds / 60))} minutes.`}
                    </Text>
                    {otpStatus.code_active && (
                      <TouchableOpacity style={styles.secondaryBtn} onPress={resumeCode} activeOpacity={0.8}>
                        <Text style={styles.secondaryBtnText}>You already have a code — enter it</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}

                <TouchableOpacity
                  accessibilityRole="button"
                  style={[styles.primaryBtn, (isLoading || otpStatus?.attempts_remaining === 0) && styles.btnDisabled]}
                  onPress={handleContinueFromPhone}
                  disabled={isLoading || otpStatus?.attempts_remaining === 0}
                  activeOpacity={0.85}
                >
                  {isLoading ? (
                    <View style={styles.rowCentered}>
                      <ActivityIndicator size="small" color="#FFFFFF" />
                      <Text style={styles.primaryBtnText}>Sending code...</Text>
                    </View>
                  ) : (
                    <Text style={styles.primaryBtnText}>Send Code via WhatsApp</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  accessibilityRole="button"
                  style={[styles.secondaryBtn, (isLoading || otpStatus?.attempts_remaining === 0) && styles.btnDisabled]}
                  onPress={() => {
                    if (!isValidForCountry(country, phoneDigits)) {
                      setErrorMsg(`Please enter a valid phone number for ${getCountry(country).name}.`);
                      return;
                    }
                    handleSendOtp('sms');
                  }}
                  disabled={isLoading || otpStatus?.attempts_remaining === 0}
                  activeOpacity={0.8}
                >
                  <Text style={styles.secondaryBtnText}>Send via SMS</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.body}>
                <Text style={styles.description}>
                  Code sent via {verificationChannel === 'whatsapp' ? 'WhatsApp' : 'SMS'} to{' '}
                  <Text style={styles.phoneHighlight}>+{getCountry(country).dialCode} {phoneDigits}</Text>.
                </Text>

                <TouchableOpacity
                  style={styles.secondaryBtn}
                  onPress={handleChangeNumber}
                  disabled={isLoading}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel="Change the phone number"
                >
                  <Text style={styles.secondaryBtnText}>Wrong number? Change number</Text>
                </TouchableOpacity>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>6-digit code</Text>
                  <TextInput
                    style={styles.otpInput}
                    value={verificationCode}
                    onChangeText={(val) => setVerificationCode(val.replace(/\D/g, ''))}
                    placeholder="123456"
                    placeholderTextColor={COLORS.textLight}
                    accessibilityLabel="6-digit verification code"
                    // iOS reads textContentType; "one-time-code" alone doesn't map to
                    // Android's SMS-OTP autofill hint (HintConstants.AUTOFILL_HINT_SMS_OTP) --
                    // only the literal "sms-otp" value does -- so both are set explicitly
                    // rather than relying on one cross-platform string to cover both.
                    textContentType="oneTimeCode"
                    autoComplete={Platform.OS === 'android' ? 'sms-otp' : 'one-time-code'}
                    keyboardType="number-pad"
                    maxLength={6}
                    autoFocus
                  />
                </View>

                {codesLeft && (
                  <Text style={styles.attemptsText}>
                    {codesLeft.left > 0
                      ? `Codes left this hour: ${codesLeft.left} OF ${codesLeft.limit}`
                      : 'No more codes this hour. Try again later.'}
                  </Text>
                )}

                <TouchableOpacity
                  accessibilityRole="button"
                  style={[styles.primaryBtn, isLoading && styles.btnDisabled]}
                  onPress={handleVerifyOtp}
                  disabled={isLoading}
                  activeOpacity={0.85}
                >
                  {isLoading ? (
                    <View style={styles.rowCentered}>
                      <ActivityIndicator size="small" color={COLORS.textWhite} />
                      <Text style={styles.primaryBtnText}>Verifying...</Text>
                    </View>
                  ) : (
                    <Text style={styles.primaryBtnText}>Verify Code</Text>
                  )}
                </TouchableOpacity>

                {cooldownCountdown > 0 ? (
                  <View style={[styles.secondaryBtn, styles.rowCentered]}>
                    <Clock size={15} color={COLORS.textMuted} />
                    <Text style={styles.attemptsText}>Resend in {cooldownCountdown}s</Text>
                  </View>
                ) : (
                  <TouchableOpacity
                    accessibilityRole="button"
                    style={[styles.secondaryBtn, (isLoading || codesLeft?.left === 0) && styles.btnDisabled]}
                    onPress={() => handleSendOtp(verificationChannel)}
                    disabled={isLoading || codesLeft?.left === 0}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.secondaryBtnText}>Resend code</Text>
                  </TouchableOpacity>
                )}

                {verificationChannel === 'whatsapp' && (
                  <TouchableOpacity
                    style={styles.secondaryBtn}
                    onPress={() => {
                      setErrorMsg(null);
                      handleSendOtp('sms');
                    }}
                    disabled={isLoading}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.secondaryBtnText}>Send via SMS</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            <TouchableOpacity accessibilityRole="button" style={styles.signOutBtn} onPress={() => logout()} activeOpacity={0.7}>
              <Text style={styles.signOutBtnText}>Sign out</Text>
            </TouchableOpacity>
          </ScrollView>
        </ModalKeyboardAvoider>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.canvas },
  flexFill: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    paddingHorizontal: 24,
    paddingVertical: 24,
  },
  header: { gap: 10, marginBottom: 24 },
  stepIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.sageTintBadgeBg,
    marginBottom: 4,
  },
  title: {
    fontFamily: FONT_DISPLAY,
    fontSize: 33,
    letterSpacing: -0.7,
    color: COLORS.textCoffee,
    maxWidth: 360,
  },
  subtitle: { fontFamily: FONT_BODY, fontSize: 15, color: COLORS.textMuted },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.accentRedTintBg,
    borderColor: COLORS.accentRedTintBorder,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  errorText: { fontFamily: FONT_BODY_BOLD, fontSize: 14, color: COLORS.accentRedTintText, flex: 1 },
  body: {
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.kraftBorder,
    borderRadius: 16,
    backgroundColor: COLORS.card,
    padding: 16,
  },
  description: { fontFamily: FONT_BODY, fontSize: 15, color: COLORS.textMuted },
  phoneHighlight: { fontFamily: FONT_BODY_BOLD, color: COLORS.textCoffee },
  inputGroup: { gap: 8, marginBottom: 4 },
  inputLabel: { fontFamily: FONT_BODY_BOLD, fontSize: 15, color: COLORS.textCoffee },
  otpInput: {
    minHeight: 56,
    backgroundColor: COLORS.canvas,
    borderWidth: 1,
    borderColor: COLORS.kraftBorder,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 8,
    fontSize: 23,
    color: COLORS.textCoffee,
    textAlign: 'center',
    letterSpacing: 5,
    fontFamily: LEDGER_MONO,
  },
  attemptsText: { fontFamily: FONT_BODY, fontSize: 14, color: COLORS.textMuted },
  primaryBtn: {
    minHeight: 52,
    backgroundColor: COLORS.coffee,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontFamily: FONT_BODY_BOLD, fontSize: 15, color: COLORS.textWhite, textAlign: 'center' },
  btnDisabled: { opacity: 0.55 },
  secondaryBtn: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  secondaryBtnText: {
    fontFamily: FONT_BODY_BOLD,
    fontSize: 14,
    color: COLORS.coffeeDark,
    textAlign: 'center',
  },
  rowCentered: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  signOutBtn: {
    marginTop: 12,
    minHeight: 48,
    alignSelf: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  signOutBtnText: { fontFamily: FONT_BODY_BOLD, fontSize: 14, color: COLORS.textMuted },
});
