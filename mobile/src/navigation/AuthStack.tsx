import React, { useEffect, useState } from 'react';
import { BackHandler } from 'react-native';
import { LoginScreen } from '../screens/LoginScreen';
import { RegisterScreen } from '../screens/RegisterScreen';
import { ForgotPasswordScreen } from '../screens/ForgotPasswordScreen';
import { VerifyCodeScreen } from '../screens/VerifyCodeScreen';
import { ResetPasswordScreen } from '../screens/ResetPasswordScreen';

export type AuthScreen =
  | 'login'
  | 'register'
  | 'forgotPassword'
  | 'verifyCode'
  | 'resetPassword';

/**
 * Unauthenticated navigation stack.
 * Strictly isolated from authenticated Owner / Garage / Admin navigators,
 * bottom tab bars, drawers, and authenticated overlays.
 */
export const AuthStack: React.FC = () => {
  const [currentScreen, setCurrentScreen] = useState<AuthScreen>('login');
  const [prefilledEmail, setPrefilledEmail] = useState<string>('');
  const [loginSuccessNotice, setLoginSuccessNotice] = useState<string | null>(null);
  const [recoveryIdentifier, setRecoveryIdentifier] = useState<string>('');
  const [recoveryNotice, setRecoveryNotice] = useState<string | null>(null);
  const [recoveryDevCode, setRecoveryDevCode] = useState<string | null>(null);
  const [recoveryResetToken, setRecoveryResetToken] = useState<string>('');

  useEffect(() => {
    const onBackPress = (): boolean => {
      if (currentScreen === 'resetPassword') {
        setCurrentScreen('verifyCode');
        return true;
      }
      if (currentScreen === 'verifyCode') {
        setRecoveryResetToken('');
        setCurrentScreen('forgotPassword');
        return true;
      }
      if (currentScreen === 'forgotPassword' || currentScreen === 'register') {
        setCurrentScreen('login');
        return true;
      }
      // On root Login screen, allow normal OS back / exit behavior
      return false;
    };

    const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => subscription.remove();
  }, [currentScreen]);

  if (currentScreen === 'register') {
    return (
      <RegisterScreen
        onNavigateToLogin={(email) => {
          if (email) setPrefilledEmail(email);
          setCurrentScreen('login');
        }}
      />
    );
  }

  if (currentScreen === 'forgotPassword') {
    return (
      <ForgotPasswordScreen
        initialIdentifier={recoveryIdentifier}
        onNavigateToLogin={() => {
          setRecoveryResetToken('');
          setRecoveryDevCode(null);
          setCurrentScreen('login');
        }}
        onContinue={({ email, message, devCode }) => {
          setRecoveryIdentifier(email);
          setRecoveryNotice(message);
          setRecoveryDevCode(devCode || null);
          setRecoveryResetToken('');
          setCurrentScreen('verifyCode');
        }}
      />
    );
  }

  if (currentScreen === 'verifyCode') {
    return (
      <VerifyCodeScreen
        identifier={recoveryIdentifier}
        initialMessage={recoveryNotice}
        devCode={recoveryDevCode}
        onBack={() => {
          setRecoveryResetToken('');
          setCurrentScreen('forgotPassword');
        }}
        onContinue={(resetToken) => {
          setRecoveryResetToken(resetToken);
          setCurrentScreen('resetPassword');
        }}
      />
    );
  }

  if (currentScreen === 'resetPassword') {
    return (
      <ResetPasswordScreen
        email={recoveryIdentifier}
        resetToken={recoveryResetToken}
        onBack={() => setCurrentScreen('verifyCode')}
        onContinue={(successMessage) => {
          const emailForLogin = recoveryIdentifier;
          setPrefilledEmail(emailForLogin);
          setLoginSuccessNotice(successMessage);
          setRecoveryIdentifier('');
          setRecoveryNotice(null);
          setRecoveryDevCode(null);
          setRecoveryResetToken('');
          setCurrentScreen('login');
        }}
      />
    );
  }

  return (
    <LoginScreen
      initialEmail={prefilledEmail}
      successNotice={loginSuccessNotice}
      onDismissSuccessNotice={() => setLoginSuccessNotice(null)}
      onNavigateToRegister={() => {
        setLoginSuccessNotice(null);
        setCurrentScreen('register');
      }}
      onNavigateToForgotPassword={() => {
        setLoginSuccessNotice(null);
        setCurrentScreen('forgotPassword');
      }}
    />
  );
};

export default AuthStack;
