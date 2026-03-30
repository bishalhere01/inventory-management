import { useState, useEffect } from "react";
import { useStore } from "../store";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { Loader2, Eye, EyeOff } from "lucide-react";
import Logo from "../assets/logo.png";
import Footer from "../components/Footer";

export default function Login() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const { login } = useStore();
  const navigate = useNavigate();
  const location = useLocation();


  // Auto-redirect if already authenticated with returnUrl
  useEffect(() => {
    // Check if user is already authenticated
    const savedUser = sessionStorage.getItem('crm_auth_user');
    const sessionExpiry = sessionStorage.getItem('crm_session_expiry');
    const isAuthenticated = savedUser && sessionExpiry && parseInt(sessionExpiry, 10) > Date.now();
    
    if (isAuthenticated) {
      // Check for returnUrl query parameter
      const searchParams = new URLSearchParams(location.search);
      const returnUrl = searchParams.get('returnUrl');
      
      if (returnUrl) {
        // User is already logged in and has a returnUrl - redirect immediately
        console.log("Already authenticated, redirecting to:", returnUrl);
        navigate(returnUrl, { replace: true });
      }
    }
  }, [location, navigate]);

  // Auto-redirect for Public Scans (Mobile/Unauthenticated)
  useEffect(() => {
    // Check if we came from a protected route with scan params
    const fromPath = location.state?.from?.pathname || "";
    const fromSearch = location.state?.from?.search || "";
    const fullUrl = fromPath + fromSearch;

    if (fullUrl.includes("scan_uid=")) {
        const match = fullUrl.match(/scan_uid=([^&]*)/);
        if (match && match[1]) {
            // Found a Batch ID! Redirect to public scan page immediately
            console.log("Redirecting unauth scan to public page:", match[1]);
            navigate(`/scan-public/${match[1]}`, { replace: true });
        }
    }
  }, [location, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    // Artificial delay for smooth UX
    await new Promise((resolve) => setTimeout(resolve, 600));

    try {
      const result = await login(identifier, password);
      if (result.success) {
        // Check for returnUrl query parameter first (from QR scan redirect)
        const searchParams = new URLSearchParams(location.search);
        const returnUrl = searchParams.get('returnUrl');
        
        let from = "/";
        
        if (returnUrl) {
          // QR scan redirect - use returnUrl from query parameter
          from = returnUrl;
        } else if (location.state?.from?.pathname) {
          // Protected route redirect - use location state
          from = location.state.from.pathname + (location.state.from.search || '');
        } else if (result.user?.role === 'qr-scan') {
          // QR Scan users should go to their dedicated page
          from = '/issuance';
        }
        
        console.log("Redirecting to:", from); 
        navigate(from, { replace: true });
      } else {
        setError(result.message);
        setLoading(false);
      }
    } catch (err) {
      setError("An unexpected error occurred");
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full flex-col lg:flex-row overflow-hidden bg-white">
      {/* Left Panel - Rich Brand Red with Premium Pattern (hidden on mobile) */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-brand-red items-center justify-center overflow-hidden">
        {/* Abstract Architectural Pattern Overlay */}
        <div
          className="absolute inset-0 opacity-10"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
          }}
        ></div>

        {/* Gradient Overlay for Depth */}
        <div className="absolute inset-0 bg-gradient-to-tr from-black/20 to-transparent"></div>

        <div className="relative z-10 text-center px-8 sm:px-12 lg:px-16 max-w-lg">
          <div className="mb-10 flex justify-center">
            {/* Logo Container for High Contrast */}
            <div className="bg-white p-6 rounded-3xl shadow-2xl shadow-black/20 transform rotate-3 hover:rotate-0 transition-transform duration-500">
              <img
                src={Logo}
                alt="J & J Baker's Cakes"
                className="h-28 lg:h-32 object-contain"
              />
            </div>
          </div>

          <h1 className="text-4xl lg:text-5xl font-bold mb-6 text-white tracking-tight drop-shadow-md">
            Professional Grade
            <br />
            Culinary Management
          </h1>
          <p className="text-base lg:text-lg text-red-100 font-medium leading-relaxed">
            Streamline your operations with our enterprise-class platform.
            Designed for efficiency, built for scale.
          </p>

          {/* Stats/Badge Example */}
          <div className="mt-10 lg:mt-12 flex items-center justify-center gap-6 lg:gap-8">
            <div className="text-center">
              <div className="text-2xl lg:text-3xl font-black text-white">
                100%
              </div>
              <div className="text-xs text-red-200 mt-1">Uptime</div>
            </div>
            <div className="w-px h-10 bg-white/20"></div>
            <div className="text-center">
              <div className="text-2xl lg:text-3xl font-black text-white">
                Secure
              </div>
              <div className="text-xs text-red-200 mt-1">Platform</div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Panel - Clean White Minimalist Form */}
      <div className="flex-1 flex flex-col p-6 sm:p-8 lg:p-12 bg-white">
        
        {/* Form Container - Takes up remaining space and centers contents */}
        <div className="flex-1 flex items-center justify-center">
          <div className="w-full max-w-md lg:max-w-lg">
            
            {/* Mobile Logo Header */}
            <div className="text-center mb-8 lg:mb-12 lg:hidden">
              <div className="inline-block bg-white p-4 sm:p-6 rounded-2xl shadow-lg mb-4 sm:mb-6 border border-slate-100">
                <img
                  src={Logo}
                  alt="J & J Baker's Cakes"
                  className="h-16 sm:h-20 object-contain"
                />
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
                Sign In
              </h2>
            </div>

            <div className="bg-white">
              <div className="text-left mb-8 lg:mb-12 hidden lg:block">
                <h2 className="text-3xl lg:text-4xl font-extrabold text-slate-900 tracking-tight mb-2">
                  Welcome Back
                </h2>
                <p className="text-slate-500 text-base">
                  Please enter your credentials to access the admin panel.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5 sm:space-y-6">
                <div>
                  <label className="block text-xs font-bold text-slate-900 mb-2">
                    Email or Username
                  </label>
                  <div className="relative group">
                    <input
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      className="block w-full rounded-xl border-slate-200 bg-slate-100 py-3.5 sm:py-2 pl-4 pr-4 text-slate-900 placeholder:text-slate-400 focus:border-brand-red focus:ring-4 focus:ring-brand-red/10 focus:bg-white transition-all outline-none font-medium text-sm sm:text-base"
                      placeholder="admin@example.com"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label className="block text-xs font-bold text-slate-900">
                      Password
                    </label>
                  </div>
                  <div className="relative group">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="block w-full rounded-xl border-slate-200 bg-slate-100 py-3.5 sm:py-2 pl-4 pr-12 text-slate-900 placeholder:text-slate-400 focus:border-brand-red focus:ring-4 focus:ring-brand-red/10 focus:bg-white transition-all outline-none font-medium text-sm sm:text-base"
                      placeholder="••••••••"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors focus:outline-none"
                    >
                      {showPassword ? (
                        <EyeOff className="h-5 w-5" />
                      ) : (
                        <Eye className="h-5 w-5" />
                      )}
                    </button>
                  </div>
                </div>

                {error && (
                  <div className="text-sm text-red-600 bg-red-50 border-l-4 border-red-500 p-4 rounded-r-lg flex items-start gap-3 animate-[shake_0.5s_ease-in-out]">
                    <p className="font-semibold">{error}</p>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl bg-brand-red px-3 py-3.5 sm:py-2 text-sm sm:text-base font-bold text-white shadow-xl shadow-red-500/20 hover:bg-red-700 hover:shadow-red-600/30 transform active:scale-[0.98] outline-none transition-all disabled:opacity-70 disabled:cursor-not-allowed mt-4 sm:mt-6"
                >
                  {loading ? (
                    <span className="flex items-center justify-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin text-white" />{" "}
                      Accessing Dashboard...
                    </span>
                  ) : (
                    "Sign In to Dashboard"
                  )}
                </button>

                <div className="text-center mt-4 sm:mt-6">
                  <Link
                    to="/forgot-password"
                    className="text-sm font-semibold text-slate-500 hover:text-brand-red transition-colors"
                  >
                    Forgot Password?
                  </Link>
                </div>
              </form>
            </div>
          </div>
        </div>

        {/* Footer - Positioned at the bottom */}
        <div className="w-full flex justify-center pt-8 mt-auto text-center">
          <Footer />
        </div>
      </div>
    </div>
  );
}
