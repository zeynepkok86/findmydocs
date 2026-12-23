import { useMemo } from 'react';
import { Text } from 'react-native';
import { findMatches, splitByMatches } from '../highlight';
import { createStyles } from '../theme';

export default function HighlightedText({ text, tokens, style, numberOfLines, selectable }) {
  const styles = useStyles();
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

const useStyles = createStyles((colors) => ({
  mark: { backgroundColor: colors.mark, color: colors.markText },
}));
