import PickerModal from '@/components/PickerModal';
import { colors, common } from '@/src/theme';
import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface SelectFieldProps<T> {
  label: string;
  placeholder: string;
  pickerTitle: string;
  items: T[];
  keyOf: (item: T) => string;
  labelOf: (item: T) => string;
  selectedKey?: string;
  onSelect: (item: T) => void;
  disabled?: boolean;
}

/**
 * A labelled field that opens a list to pick one value from.
 */
export default function SelectField<T>(props: SelectFieldProps<T>) {
  const { label, placeholder, pickerTitle, items, keyOf, labelOf, selectedKey, onSelect, disabled } = props;
  const [open, setOpen] = useState(false);
  const selected = items.find(item => keyOf(item) === selectedKey);

  return (
    <View>
      <Text style={common.label}>{label}</Text>
      <TouchableOpacity
        style={styles.field}
        onPress={() => setOpen(true)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selected ? labelOf(selected) : placeholder}`}
      >
        <Text style={[styles.text, !selected && { color: colors.textFaint }]} numberOfLines={1}>
          {selected ? labelOf(selected) : placeholder}
        </Text>
        <Text style={styles.arrow}>▼</Text>
      </TouchableOpacity>
      <PickerModal<T>
        visible={open}
        title={pickerTitle}
        items={items}
        keyOf={keyOf}
        labelOf={labelOf}
        selectedKey={selectedKey}
        onSelect={onSelect}
        onClose={() => setOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    ...StyleSheet.flatten(common.input),
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  text: {
    flex: 1,
    fontSize: 16,
    color: colors.text,
  },
  arrow: {
    fontSize: 14,
    color: colors.textFaint,
    marginLeft: 8,
  },
});
