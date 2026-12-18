import { Alert as NativeAlert, Platform } from 'react-native';

type AlertArguments = Parameters<typeof NativeAlert.alert>;

export const Alert = {
  alert(...args: AlertArguments) {
    if (Platform.OS !== 'web') {
      NativeAlert.alert(...args);
      return;
    }

    const [title, message, buttons] = args;
    const text = message ? `${title}\n\n${message}` : title;

    if (!buttons?.length) {
      window.alert(text);
      return;
    }

    const actionButton = buttons.find((button) => button.style !== 'cancel');
    const cancelButton = buttons.find((button) => button.style === 'cancel');
    if (buttons.length > 1 && actionButton) {
      if (window.confirm(text)) {
        actionButton.onPress?.();
      } else {
        cancelButton?.onPress?.();
      }
      return;
    }

    window.alert(text);
    actionButton?.onPress?.();
  },
};
