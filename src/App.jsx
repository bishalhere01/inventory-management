import { RouterProvider } from 'react-router-dom';
import { router } from './router';
import { StoreProvider } from './store';

function App() {
  // Store provider wraps the application
  return (
    <StoreProvider>
      <RouterProvider router={router} />
    </StoreProvider>
  );
}

export default App;
