import { colors, common } from '@/src/theme';
import React from 'react';
import { FlatList, Modal, Text, TouchableOpacity, View } from 'react-native';

interface PickerModalProps<T> {
  visible: boolean;
  title: string;
  items: T[];
  keyOf: (item: T) => string;
  labelOf: (item: T) => string;
  selectedKey?: string;
  onSelect: (item: T) => void;
  onClose: () => void;
}

/**
 * Bottom-sheet list picker used for currency and payer selection.
 */
export default function PickerModal<T>({
  visible,
  title,
  items,
  keyOf,
  labelOf,
  selectedKey,
  onSelect,
  onClose,
}: PickerModalProps<T>) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={common.modalOverlay}>
        <View style={common.modalSheet}>
          <View style={common.modalHeader}>
            <Text style={common.modalTitle}>{title}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={12}>
              <Text style={{ fontSize: 20, color: colors.textMuted }}>✕</Text>
            </TouchableOpacity>
          </View>
          <FlatList
            data={items}
            keyExtractor={keyOf}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[common.modalItem, keyOf(item) === selectedKey && common.modalItemSelected]}
                onPress={() => {
                  onSelect(item);
                  onClose();
                }}
              >
                <Text
                  style={[
                    common.modalItemText,
                    keyOf(item) === selectedKey && { color: colors.primary, fontWeight: '600' },
                  ]}
                >
                  {labelOf(item)}
                </Text>
              </TouchableOpacity>
            )}
          />
        </View>
      </View>
    </Modal>
  );
}
