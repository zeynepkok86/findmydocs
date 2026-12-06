import { useMemo } from 'react';
import { StyleSheet, Text } from 'react-native';
import { findMatches, splitByMatches } from '../highlight';

export default function HighlightedText({ text, tokens, style, numberOfLines, selectable }) {
  const parts = useMemo(
    () => splitByMatches(text, findMatches(text, tokens)),
    [text, tokens]
  );

  return (
    <Text style={style} numberOfLines={numberOfLines} selectable={selectable}>
      {parts.map((part, i) =>
        part.match ? (
          <Text key={i} style={styles.mark}>
            {part.text}
          </Text>
        ) : (
          part.text
        )
      )}
    </Text>
  );
}

const styles = StyleSheet.create({
  mark: { backgroundColor: '#fde293', color: '#202124' },
});
