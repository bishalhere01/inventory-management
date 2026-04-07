import { useState, useEffect } from "react";
import { useStore } from "../store";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { Loader2, Eye, EyeOff } from "lucide-react";
const Logo = "../public/swiftshell.png";
import Footer from "../components/Footer";

export default function Login() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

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
      // NOTE: We could handle rememberMe here, but since logic shouldn't change, we just pass the two original args.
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
    <div className="flex min-h-screen w-full flex-col lg:flex-row overflow-hidden bg-white font-sans">
      {/* Left Panel - Orange Gradient with Cloud Shapes */}
      <div className="hidden lg:flex lg:w-[45%] relative bg-gradient-to-br from-[#E15312] to-[#E15312] items-center justify-center overflow-hidden shadow-2xl z-10 w-full h-screen">
        
        {/* Decorative Cloud Shapes (Right Edge) */}
        <div className="absolute right-0 top-0 bottom-0 flex flex-col justify-center pointer-events-none translate-x-[50%] scale-y-110">
            <div className="w-32 h-32 bg-white/40 rounded-full blur-md absolute top-[5%] right-8"></div>
            <div className="w-40 h-40 bg-white/20 rounded-full blur-sm absolute top-[15%] right-12"></div>
            
            <div className="w-64 h-64 bg-white/30 rounded-full absolute -top-10 right-0"></div>
            <div className="w-48 h-48 bg-white/50 rounded-full absolute top-[15%] right-0"></div>
            <div className="w-56 h-56 bg-white/80 rounded-full absolute top-[30%] -right-10"></div>
            <div className="w-80 h-80 bg-white rounded-full absolute top-[40%] right-0"></div>
            <div className="w-72 h-72 bg-white/90 rounded-full absolute top-[60%] -right-5"></div>
            <div className="w-60 h-60 bg-white/60 rounded-full absolute top-[80%] right-0"></div>
            <div className="w-48 h-48 bg-white/40 rounded-full absolute -bottom-10 right-4"></div>
        </div>

        {/* Floating gradient orb */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[150%] h-[150%] opacity-20 pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle, rgba(255,166,0,0.8) 0%, rgba(225,83,18,0) 70%)' }}></div>

        <div className="relative z-20 px-8 sm:px-12 lg:px-16 w-full flex flex-col justify-center items-start h-full pb-10">
          <h2 className="text-[34px] font-bold text-white mb-12 tracking-wide font-sans">Welcome to</h2>
          
          <div className="mb-10 w-full flex justify-start">
            {/* Displaying logo naturally without white-out filter */}
            <img
              src={Logo}
              alt="Brand Logo"
              className="h-32 lg:h-36 object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.15)] rounded-2xl"
            />
          </div>
          
          <div className="mt-8 text-left">
            <p className="text-[14px] text-white/90 font-medium leading-relaxed max-w-sm">
              With the love of crores of people SwiftShell won<br/>
              Most Emerging Brand of India 2023
            </p>
          </div>
          
          <div className="absolute bottom-10 left-8 sm:left-12 lg:left-16 text-white/80 text-[13px] font-medium tracking-wide">
            Developed by <span className="font-bold text-white">Digicon Technologies PLC</span>
          </div>
        </div>
      </div>

      {/* Right Panel - Login Form */}
      <div className="flex-1 flex flex-col bg-white relative justify-center overflow-x-hidden min-h-screen">
        
        {/* Faded right watermark logo */}
        <div className="absolute top-1/2 right-0 transform translate-x-[30%] -translate-y-1/3 opacity-[0.03] pointer-events-none z-0">
           <img src={Logo} alt="Background Logo Watermark" className="h-[600px] object-contain drop-shadow-xl saturate-200" />
        </div>

        <div className="w-full max-w-md mx-auto relative z-10 px-6 sm:px-10 py-12 flex flex-col justify-center min-h-[80vh]">
            
            {/* Mobile Header */}
            <div className="text-center mb-10 lg:hidden">
              <img
                src={Logo}
                alt="Brand Logo"
                className="h-24 mx-auto object-contain"
              />
            </div>

            <div className="mb-12">
              <h2 className="text-[42px] font-bold text-[#E15312] mb-3 leading-none tracking-tight">
                Log in
              </h2>
              <p className="text-slate-400 text-[15px] font-medium">
                Please fill in your credentials to login.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-8">
              <div>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="block w-full border-0 border-b-2 border-slate-200 py-2.5 px-0 text-slate-800 placeholder:text-slate-400 focus:border-[#E15312] focus:ring-0 bg-transparent transition-colors outline-none text-[16px] font-medium"
                  placeholder="EMP123456"
                />
              </div>

              <div>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="block w-full border-0 border-b-2 border-slate-200 py-2.5 px-0 pr-10 text-slate-800 placeholder:text-slate-400 focus:border-[#E15312] focus:ring-0 bg-transparent transition-colors outline-none text-[16px] font-medium"
                    placeholder="Password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-0 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-[#E15312] transition-colors focus:outline-none"
                  >
                    {showPassword ? (
                      <EyeOff className="h-5 w-5" />
                    ) : (
                      <Eye className="h-5 w-5" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <div className="flex items-center">
                  <input 
                    type="checkbox" 
                    id="remember" 
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded-[3px] border-2 border-[#E15312] text-[#E15312] accent-[#E15312] cursor-pointer" 
                  />
                  <label htmlFor="remember" className="ml-2.5 block text-[15px] text-[#E15312] font-semibold cursor-pointer">
                    Remember Me
                  </label>
                </div>
                <Link to="/forgot-password" className="text-[14px] text-[#E15312] font-semibold hover:underline">
                  Forgot Password?
                </Link>
              </div>

              {error && (
                <div className="text-sm text-red-500 font-medium">
                  {error}
                </div>
              )}

              <div className="pt-5">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-[140px] rounded-[10px] bg-[#E15312] px-4 py-3.5 text-[17px] font-bold text-white shadow-[0_4px_14px_0_rgba(225,83,18,0.39)] hover:shadow-[0_6px_20px_rgba(225,83,18,0.23)] hover:bg-[#c9450c] transform active:scale-95 outline-none transition-all disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <span className="flex items-center justify-center gap-2">
                      <Loader2 className="h-5 w-5 animate-spin text-white" />
                    </span>
                  ) : (
                    "Log in"
                  )}
                </button>
              </div>
            </form>

            <div className="mt-14 text-left text-[14px] italic text-slate-400 font-medium tracking-wide">
                *Do not share your login credentials with anyone.
            </div>
            
            <div className="mt-auto pt-10 flex justify-center text-xs opacity-50 hover:opacity-100 transition-opacity">
               <Footer />
            </div>
        </div>
      </div>
    </div>
  );
}

