// The one app-level error boundary (port of web shared/components/ErrorBoundary.jsx).
// A render error shows this recovery screen instead of a blank app.
import React from 'react';
import { View, ScrollView } from 'react-native';
import { AlertTriangle, RotateCcw } from 'lucide-react-native';
import { Text } from './ui/Text';
import { Press } from './ui/Press';
import { brand, red, stone } from '../theme';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error) {
    if (__DEV__) {
      console.error('Unhandled UI error:', error);
    }
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    this.props.onReset?.();
  };

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8f4fb', paddingHorizontal: 24 }}>
        <View style={{ maxWidth: 320, alignItems: 'center', gap: 12 }}>
          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: red[100], alignItems: 'center', justifyContent: 'center' }}>
            <AlertTriangle size={24} color={red[600]} />
          </View>
          <Text style={{ fontSize: 14, fontWeight: '700', color: stone[900] }}>Something went wrong</Text>
          <Text style={{ fontSize: 12, color: stone[500], textAlign: 'center', lineHeight: 19 }}>
            This screen hit an unexpected error. Your cart and bookings are safe — tap below to return home.
          </Text>
          {__DEV__ && this.state.error ? (
            <ScrollView style={{ maxHeight: 200, alignSelf: 'stretch', backgroundColor: red[50], borderWidth: 1, borderColor: red[200], padding: 8 }}>
              <Text style={{ fontSize: 10, color: red[700] }}>{String(this.state.error)}</Text>
            </ScrollView>
          ) : null}
          <Press
            onPress={this.handleReset}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: brand.maroon, borderRadius: 12 }}
          >
            <RotateCcw size={14} color="#fff" />
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>Back to Home</Text>
          </Press>
        </View>
      </View>
    );
  }
}

export default ErrorBoundary;
