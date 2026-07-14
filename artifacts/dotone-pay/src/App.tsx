import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Route, Switch, Router as WouterRouter } from 'wouter';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { Login } from './pages/auth/Login';
import { Register } from './pages/auth/Register';
import { Wallets } from './pages/Wallets';
import { WalletDetail } from './pages/WalletDetail';
import { Send } from './pages/Send';
import { Transactions } from './pages/Transactions';
import { Crypto } from './pages/Crypto';
import { Cards } from './pages/Cards';
import { CardDetail } from './pages/CardDetail';
import { Settings } from './pages/Settings';

const queryClient = new QueryClient();

function AppRouter() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/login" component={Login} />
        <Route path="/register" component={Register} />
        <Route path="/wallets" component={Wallets} />
        <Route path="/wallets/:id" component={WalletDetail} />
        <Route path="/send" component={Send} />
        <Route path="/transactions" component={Transactions} />
        <Route path="/crypto" component={Crypto} />
        <Route path="/cards" component={Cards} />
        <Route path="/cards/:id" component={CardDetail} />
        <Route path="/settings" component={Settings} />
        <Route>
          <div className="flex h-[50vh] items-center justify-center">
            <h1 className="text-2xl font-bold text-muted-foreground">404 - Not Found</h1>
          </div>
        </Route>
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
        <AppRouter />
      </WouterRouter>
    </QueryClientProvider>
  );
}

export default App;
