import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { moderateScale, scale, verticalScale } from 'react-native-size-matters';
import { colors } from '../theme/colors';

type SheetOption = {
  key: string;
  label: string;
  subtitle?: string;
  danger?: boolean;
};

type AppSheetModalProps = {
  visible: boolean;
  title: string;
  message?: string;
  options?: SheetOption[];
  selectedKey?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmDanger?: boolean;
  children?: ReactNode;
  onSelect?: (key: string) => void;
  onConfirm?: () => void;
  onClose: () => void;
};

/**
 * Bottom-sheet style modal for confirms and single-choice selections.
 */
export function AppSheetModal({
  visible,
  title,
  message,
  options,
  selectedKey,
  confirmLabel,
  cancelLabel = 'Cancel',
  confirmDanger,
  children,
  onSelect,
  onConfirm,
  onClose,
}: AppSheetModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <View style={styles.handle} />
          <Text style={styles.title}>{title}</Text>
          {message ? <Text style={styles.message}>{message}</Text> : null}

          {children}

          {options?.map((opt) => {
            const active = selectedKey === opt.key;
            return (
              <Pressable
                key={opt.key}
                style={[styles.option, active && styles.optionActive]}
                onPress={() => onSelect?.(opt.key)}
              >
                <View style={styles.optionCopy}>
                  <Text
                    style={[
                      styles.optionLabel,
                      opt.danger && styles.optionDanger,
                      active && styles.optionLabelActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                  {opt.subtitle ? (
                    <Text style={styles.optionSub}>{opt.subtitle}</Text>
                  ) : null}
                </View>
                <View style={[styles.radio, active && styles.radioActive]} />
              </Pressable>
            );
          })}

          <View style={styles.actions}>
            <Pressable style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelText}>{cancelLabel}</Text>
            </Pressable>
            {onConfirm ? (
              <Pressable
                style={[styles.confirmBtn, confirmDanger && styles.confirmDanger]}
                onPress={onConfirm}
              >
                <Text
                  style={[
                    styles.confirmText,
                    confirmDanger && styles.confirmTextDanger,
                  ]}
                >
                  {confirmLabel ?? 'Confirm'}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: moderateScale(24),
    borderTopRightRadius: moderateScale(24),
    paddingHorizontal: scale(20),
    paddingTop: verticalScale(10),
    paddingBottom: verticalScale(28),
  },
  handle: {
    alignSelf: 'center',
    width: scale(40),
    height: verticalScale(4),
    borderRadius: 2,
    backgroundColor: '#E5E7EB',
    marginBottom: verticalScale(14),
  },
  title: {
    color: '#111111',
    fontSize: moderateScale(18),
    fontWeight: '800',
    marginBottom: verticalScale(6),
  },
  message: {
    color: '#6B7280',
    fontSize: moderateScale(13),
    lineHeight: moderateScale(19),
    marginBottom: verticalScale(12),
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(12),
    paddingVertical: verticalScale(12),
    paddingHorizontal: scale(12),
    borderRadius: moderateScale(14),
    marginBottom: verticalScale(6),
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
  },
  optionActive: {
    borderColor: colors.cta,
    backgroundColor: '#F4FBE8',
  },
  optionCopy: { flex: 1 },
  optionLabel: {
    color: '#111111',
    fontSize: moderateScale(15),
    fontWeight: '700',
  },
  optionLabelActive: {
    color: colors.ctaText,
  },
  optionDanger: {
    color: colors.danger,
  },
  optionSub: {
    marginTop: 2,
    color: '#6B7280',
    fontSize: moderateScale(12),
  },
  radio: {
    width: moderateScale(18),
    height: moderateScale(18),
    borderRadius: moderateScale(9),
    borderWidth: 2,
    borderColor: '#D1D5DB',
  },
  radioActive: {
    borderColor: colors.ctaText,
    backgroundColor: colors.cta,
  },
  actions: {
    flexDirection: 'row',
    gap: scale(10),
    marginTop: verticalScale(14),
  },
  cancelBtn: {
    flex: 1,
    height: verticalScale(48),
    borderRadius: moderateScale(14),
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    color: '#111111',
    fontWeight: '700',
    fontSize: moderateScale(14),
  },
  confirmBtn: {
    flex: 1,
    height: verticalScale(48),
    borderRadius: moderateScale(14),
    backgroundColor: colors.cta,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmDanger: {
    backgroundColor: '#FEE2E2',
  },
  confirmText: {
    color: colors.ctaText,
    fontWeight: '800',
    fontSize: moderateScale(14),
  },
  confirmTextDanger: {
    color: colors.danger,
  },
});
