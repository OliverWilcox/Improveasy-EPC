import React from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import GUIDE_HTML from '../../src/data/guideHtml';
import { COLORS } from '../../src/constants';

export default function GuideScreen() {
  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <WebView
        source={{ html: GUIDE_HTML }}
        style={styles.webview}
        originWhitelist={['*']}
        javaScriptEnabled
        scrollEnabled
        showsVerticalScrollIndicator={false}
        backgroundColor={COLORS.NAVY}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.NAVY },
  webview: { flex: 1, backgroundColor: COLORS.NAVY },
});
