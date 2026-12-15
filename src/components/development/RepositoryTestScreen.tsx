import { useState } from 'react';

import {
  ScrollView,
  Text,
  View,
  Button,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';

import { useAppTheme } from '@/hooks/useAppTheme';

import {
  runCategoryRepositoryTests,
} from '@/database/repositories/categoryRepositoryTests';

import {
  runTransactionRepositoryTests,
} from '@/database/repositories/transactionRepositoryTests';

export default function RepositoryTestScreen() {
  const { colors } = useAppTheme();

  const [running, setRunning] = useState(false);

  const [report, setReport] = useState(
    'Press the button to start repository testing.'
  );

  async function runTests() {
    if (running || !__DEV__) {
      return;
    }

    setRunning(true);

    setReport('Running category repository tests...');

    try {
      console.log(
        '===== COMBINED REPOSITORY TESTS ====='
      );

      const categoryTests =
        await runCategoryRepositoryTests();

      setReport(
        `Category tests: ${categoryTests.length} PASSED\n\n` +
        'Running transaction repository tests...'
      );

      const transactionTests =
        await runTransactionRepositoryTests();

      const total =
        categoryTests.length +
        transactionTests.length;

      const summary = [
        '===== COMBINED REPOSITORY TEST SUMMARY =====',
        '',
        `Category tests passed: ${categoryTests.length}`,
        `Transaction tests passed: ${transactionTests.length}`,
        '',
        `Total new tests passed: ${total}`,
        'Failed: 0',
        '',
        'Overall repository tests: PASSED',
        '===========================================',
      ].join('\n');

      console.log(summary);

      setReport(summary);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : String(error);

      console.error(
        '[Repository Tests] FAILED:',
        error
      );

      setReport(
        'REPOSITORY TEST FAILED\n\n' +
        message
      );
    } finally {
      setRunning(false);
    }
  }

  if (!__DEV__) {
    return null;
  }

  return (
    <ScrollView
      style={{
        flex: 1,
        backgroundColor: colors.background,
      }}
      contentContainerStyle={styles.container}
    >
      <Text
        style={[
          styles.heading,
          { color: colors.text },
        ]}
      >
        Repository Tests
      </Text>

      <Text
        style={[
          styles.description,
          { color: colors.textMuted },
        ]}
      >
        Test category and transaction operations
        using isolated temporary databases.
      </Text>

      <Button
        title={
          running
            ? 'Running tests...'
            : 'Run Repository Tests'
        }
        color={colors.primary}
        disabled={running}
        onPress={runTests}
      />

      {running && (
        <ActivityIndicator
          size="large"
          color={colors.primary}
          style={styles.loader}
        />
      )}

      <View
        style={[
          styles.report,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        <Text
          selectable
          style={[
            styles.reportText,
            { color: colors.text },
          ]}
        >
          {report}
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    paddingTop: 60,
    gap: 20,
  },

  heading: {
    fontSize: 26,
    fontWeight: 'bold',
  },

  description: {
    fontSize: 15,
    lineHeight: 23,
  },

  loader: {
    marginVertical: 15,
  },

  report: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
  },

  reportText: {
    fontSize: 14,
    lineHeight: 23,
  },
});
