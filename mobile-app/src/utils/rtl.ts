import { I18nManager, TextStyle, ViewStyle } from 'react-native';

/**
 * Computes visual alignment and flex direction that works identically
 * whether the host OS is in English (I18nManager.isRTL === false)
 * or Hebrew/Arabic (I18nManager.isRTL === true).
 *
 * Without checking I18nManager.isRTL, setting textAlign: 'right' on a
 * Hebrew-locale Android device causes React Native Yoga to double-flip
 * the text to the LEFT!
 */
export function getRtlLayout(isHe: boolean) {
  const sysRtl = I18nManager.isRTL;
  const align: TextStyle['textAlign'] = isHe
    ? (sysRtl ? 'left' : 'right')
    : (sysRtl ? 'right' : 'left');
  const rowDir: ViewStyle['flexDirection'] = isHe
    ? (sysRtl ? 'row' : 'row-reverse')
    : (sysRtl ? 'row-reverse' : 'row');
  const writingDirection: TextStyle['writingDirection'] = isHe ? 'rtl' : 'ltr';
  const textStyle: TextStyle = { textAlign: align, writingDirection };
  const autoStartMargin: ViewStyle = isHe
    ? (sysRtl ? { marginLeft: 'auto' } : { marginRight: 'auto' })
    : (sysRtl ? { marginRight: 'auto' } : { marginLeft: 'auto' });
  const endAlignItems: ViewStyle['alignItems'] = isHe
    ? (sysRtl ? 'flex-end' : 'flex-start')
    : (sysRtl ? 'flex-start' : 'flex-end');

  return {
    sysRtl,
    align,
    rowDir,
    writingDirection,
    textStyle,
    autoStartMargin,
    endAlignItems,
  };
}
