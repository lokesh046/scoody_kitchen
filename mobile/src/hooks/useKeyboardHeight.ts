import { useEffect, useState } from 'react';
import { Keyboard, LayoutAnimation, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Current on-screen keyboard height (0 when hidden). Android only: inside a
// Modal under edge-to-edge the window is not resized for the keyboard, and
// KeyboardAvoidingView's 'height' mode jumps the layout while it animates, so
// bottom sheets pad themselves by this value instead. iOS keeps using
// KeyboardAvoidingView's 'padding' mode and gets 0 here.
//
// The height can update more than once while the keyboard is opening (e.g. a
// number-pad's suggestion strip attaching a beat after the keyboard itself
// reports shown), and a plain setState snaps paddingBottom to the new value
// instantly. Two snaps that close together read as a flicker/jump, so every
// update is wrapped in a LayoutAnimation timed to the keyboard's own
// animation (falling back to 250ms where Android doesn't report one) to
// smooth it into a single motion instead.
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', (e) => {
      LayoutAnimation.configureNext(LayoutAnimation.create(e.duration || 250, LayoutAnimation.Types.easeInEaseOut, LayoutAnimation.Properties.scaleY));
      setHeight(e.endCoordinates.height);
    });
    const hide = Keyboard.addListener('keyboardDidHide', (e: any) => {
      LayoutAnimation.configureNext(LayoutAnimation.create(e?.duration || 250, LayoutAnimation.Types.easeInEaseOut, LayoutAnimation.Properties.scaleY));
      setHeight(0);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return height;
}

// Height of the Android system navigation bar under edge-to-edge (0 elsewhere).
// Bottom-sheet modals add it to their bottom padding so their last button is not
// covered by the bar.
export function useNavBarInset(): number {
  const insets = useSafeAreaInsets();
  return Platform.OS === 'android' ? insets.bottom : 0;
}
