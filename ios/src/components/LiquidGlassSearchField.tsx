import React, { useState } from 'react';
import {
  TextInput,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { ARLEN_ICON_STROKE, ArlenCloseIcon, ArlenSearchIcon } from './ArlenIcons';
import { EvoTheme } from '../theme/tokens';
import { GlassSurface } from './glass';

interface LiquidGlassSearchFieldProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
}

export const LiquidGlassSearchField: React.FC<LiquidGlassSearchFieldProps> = ({
  value,
  onChangeText,
  placeholder = 'Fájlok és mappák keresése',
}) => {
  const [focused, setFocused] = useState(false);

  return (
    <GlassSurface
      glassStyle="regular"
      intensity={28}
      style={[styles.container, focused && styles.containerFocused]}
    >
      <ArlenSearchIcon
        size={19}
        color={EvoTheme.colors.secondary}
        strokeWidth={ARLEN_ICON_STROKE}
        style={styles.searchIcon}
      />
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={EvoTheme.colors.secondary}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        returnKeyType="search"
        clearButtonMode="never"
        accessibilityLabel={placeholder}
      />
      {value.length > 0 && (
        <TouchableOpacity
          style={styles.clearButton}
          onPress={() => onChangeText('')}
          accessibilityRole="button"
          accessibilityLabel="Keresés törlése"
        >
          <ArlenCloseIcon size={16} color={EvoTheme.colors.secondary} strokeWidth={ARLEN_ICON_STROKE} />
        </TouchableOpacity>
      )}
    </GlassSurface>
  );
};

const styles = StyleSheet.create({
  container: {
    minHeight: 50,
    borderRadius: EvoTheme.radius.searchField,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  containerFocused: {
    borderColor: EvoTheme.colors.lineStrong,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  searchIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: EvoTheme.colors.ink,
    paddingVertical: 8,
  },
  clearButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
