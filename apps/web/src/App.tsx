import { BrowserRouter } from 'react-router-dom';
import { AppRoutes } from './general/routes/AppRoutes';

export function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

export default App;