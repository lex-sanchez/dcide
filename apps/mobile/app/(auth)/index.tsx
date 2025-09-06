import { useEffect } from 'react';
import { useRouter } from 'expo-router';

export default function AuthIndex() {
  const router = useRouter();

  useEffect(() => {
    // Redirect to login as the default auth screen
    router.replace('/(auth)/login');
  }, []);

  // This component shouldn't render anything as it immediately redirects
  return null;
}