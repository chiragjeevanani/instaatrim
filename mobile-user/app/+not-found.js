// Fallback to Customer Home (web: <Route path="*" element={<Navigate to="/customer" replace />} />)
import { Redirect } from 'expo-router';

export default function NotFound() {
  return <Redirect href="/" />;
}
