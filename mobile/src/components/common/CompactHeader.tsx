/**
 * CompactHeader.tsx
 *
 * Slim blue title bar used at the top of the main tab screens (Home, Jobs,
 * Tenders, Services) in place of the old tall header + separate search box.
 * Shows the screen title (and an optional short subtitle) with a search icon
 * on the right; tapping the icon expands a search field across the bar, and
 * its ✕ clears the text and collapses it again.
 */
import React, { useState } from 'react';
import {
  LayoutAnimation,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeColors, ThemeColors } from '@/theme/colors';
import { FontSize, FontWeight } from '@/theme/typography';
import { BorderRadius, Spacing } from '@/theme/spacing';

// Bar height: about half of the old headers (Home's padded two-line block,
// the native stack header on Jobs/Tenders), still a comfortable tap target.
const BAR_HEIGHT = 44;

/** The search box a header can carry; omit it for a title-only bar. */
export interface HeaderSearch {
  value: string;                     // current search text (controlled)
  onChangeText: (text: string) => void;
  placeholder?: string;
}

interface Props {
  title: string;
  subtitle?: string;       // short muted text beside the title; hidden while searching
  search?: HeaderSearch;   // no search icon when absent (e.g. guests on members-only tabs)
}

/**
 * Renders the compact header bar. The field is shown while the user has opened
 * it or while `search.value` has text — Home and the Jobs tab share one search
 * string, so text typed on one tab shows up open (without grabbing the
 * keyboard) on the other. Closing clears the search so no hidden filter is
 * left behind.
 * Used by HomeTabScreen, jobs/HomeScreen, TendersScreen and ServicesScreen.
 */
export function CompactHeader({ title, subtitle, search }: Props) {
  const Colors = useThemeColors();
  const styles = makeStyles(Colors);
  const [open, setOpen] = useState(false); // opened by tapping the icon
  const expanded = open || !!search?.value; // derived, so text set on another tab shows without an effect

  /** Expand the field with a short ease animation and put the cursor in it. */
  const expand = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpen(true);
  };

  /** Clear the search and fold the field back into the icon. */
  const collapse = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    search?.onChangeText('');
    setOpen(false);
  };

  return (
    <View style={styles.bar}>
      {search && expanded ? (
        <View style={styles.searchField}>
          <Ionicons name="search" size={16} color={Colors.textMuted} />
          <TextInput
            style={styles.input}
            placeholder={search.placeholder ?? 'Search...'}
            placeholderTextColor={Colors.textMuted}
            value={search.value}
            onChangeText={search.onChangeText}
            autoFocus={open} // keyboard only when the user tapped the icon, not when text came from another tab
            returnKeyType="search"
          />
          <TouchableOpacity onPress={collapse} hitSlop={10} accessibilityLabel="Close search">
            <Ionicons name="close" size={18} color={Colors.textMuted} />
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <View style={styles.titleRow}>
            <Text style={styles.title} numberOfLines={1}>{title}</Text>
            {subtitle ? <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text> : null}
          </View>
          {search ? (
            <TouchableOpacity onPress={expand} hitSlop={10} style={styles.iconButton} accessibilityLabel="Search">
              <Ionicons name="search" size={20} color={Colors.white} />
            </TouchableOpacity>
          ) : null}
        </>
      )}
    </View>
  );
}

const makeStyles = (Colors: ThemeColors) => StyleSheet.create({
  bar: {
    height: BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing[4],
    backgroundColor: Colors.primary,
  },
  titleRow: { flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: Spacing[2] },
  title: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.white },
  subtitle: { flexShrink: 1, fontSize: FontSize.xs, color: 'rgba(255,255,255,0.8)' },
  iconButton: { padding: Spacing[1] },
  // White pill that fills the bar while searching.
  searchField: {
    flex: 1,
    height: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing[2],
    paddingHorizontal: Spacing[3],
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.surface,
  },
  input: { flex: 1, paddingVertical: 0, fontSize: FontSize.sm, color: Colors.text },
});
