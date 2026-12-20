import { colors, common } from '@/src/theme';
import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  /** Makes the title tappable, e.g. to switch groups */
  onTitlePress?: () => void;
  right?: React.ReactNode;
}

export default function ScreenHeader({ title, subtitle, onTitlePress, right }: ScreenHeaderProps) {
  const insets = useSafeAreaInsets();

  const titleBlock = (
    <View style={{ flex: 1 }}>
      <Text style={common.headerTitle} numberOfLines={1}>
        {title}
        {onTitlePress ? <Text style={{ fontSize: 16, color: colors.textFaint }}>  ▼</Text> : null}
      </Text>
      {subtitle ? <Text style={common.headerSubtitle}>{subtitle}</Text> : null}
    </View>
  );

  return (
    <View
      style={[
        common.header,
        { paddingTop: insets.top + 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
      ]}
    >
      {onTitlePress ? (
        <TouchableOpacity style={{ flex: 1 }} onPress={onTitlePress}>
          {titleBlock}
        </TouchableOpacity>
      ) : (
        titleBlock
      )}
      {right}
    </View>
  );
}
