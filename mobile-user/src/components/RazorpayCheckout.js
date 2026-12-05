// Razorpay Standard Checkout inside a WebView — the only WebView in the app.
// The web loads checkout.js and calls `new Razorpay(options).open()`; this does the same in a
// minimal page and posts the result back. Only the public key id is used (src/config.js).
//
// Usage: <RazorpayCheckout visible options={{ amount, currency, order_id, description, prefill, theme }}
//          onSuccess={(resp) => …} onDismiss={() => …} onFailure={(err) => …} />
import React, { useMemo } from 'react';
import { Modal, View, ActivityIndicator, Linking, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RAZORPAY_KEY_ID } from '../config';

const buildHtml = (options) => `<!DOCTYPE html>
<html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<style>html,body{margin:0;height:100%;background:transparent;font-family:sans-serif}</style></head>
<body>
<script src="https://checkout.razorpay.com/v1/checkout.js"></script>
<script>
  function send(type, payload){ window.ReactNativeWebView.postMessage(JSON.stringify({type:type,payload:payload||null})); }
  (function start(){
    if (!window.Razorpay) { send('error', {description:'Could not load the payment page. Check your internet and try again.'}); return; }
    var opts = ${JSON.stringify(options)};
    opts.handler = function(r){ send('success', r); };
    opts.modal = { ondismiss: function(){ send('dismiss'); }, confirm_close: false };
    var rzp = new Razorpay(opts);
    rzp.on('payment.failed', function(r){ send('failed', r && r.error ? r.error : {description:'Payment failed'}); });
    rzp.open();
  })();
</script>
</body></html>`;

export const RazorpayCheckout = ({ visible, options, onSuccess, onDismiss, onFailure }) => {
  const insets = useSafeAreaInsets();
  const html = useMemo(() => (options ? buildHtml({ key: RAZORPAY_KEY_ID, name: 'DrimStyle', ...options }) : ''), [options]);
  if (!visible || !options) return null;

  const onMessage = (e) => {
    let msg;
    try {
      msg = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    if (msg.type === 'success') onSuccess?.(msg.payload);
    else if (msg.type === 'dismiss') onDismiss?.();
    else onFailure?.(msg.payload || { description: 'Payment failed' });
  };

  // UPI apps / intents must leave the WebView and open the installed app.
  const onShouldStart = (req) => {
    const url = req.url || '';
    if (/^(https?:|about:|data:|blob:)/i.test(url)) return true;
    Linking.openURL(url).catch(() => onFailure?.({ description: 'No app found to complete this payment.' }));
    return false;
  };

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={() => onDismiss?.()}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.6)', paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <WebView
          source={{ html, baseUrl: 'https://checkout.razorpay.com' }}
          originWhitelist={['*']}
          onMessage={onMessage}
          onShouldStartLoadWithRequest={onShouldStart}
          setSupportMultipleWindows={false}
          javaScriptEnabled
          domStorageEnabled
          startInLoadingState
          renderLoading={() => (
            <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
              <ActivityIndicator color="#fff" size="large" />
            </View>
          )}
          onError={() => onFailure?.({ description: 'Could not load the payment page. Check your internet and try again.' })}
          style={{ flex: 1, backgroundColor: 'transparent' }}
          containerStyle={{ backgroundColor: 'transparent' }}
        />
      </View>
    </Modal>
  );
};

export default RazorpayCheckout;
