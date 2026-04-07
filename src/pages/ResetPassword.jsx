import { useState, useEffect } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import {
  Loader2,
  Eye,
  EyeOff,
  ArrowLeft,
  CheckCircle,
  XCircle,
  Lock,
} from "lucide-react";
import Logo from "../assets/swiftpdf.png";

export default function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(true);
  const [tokenValid, setTokenValid] = useState(false);
  const [maskedEmail, setMaskedEmail] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

  // Verify token on mount
  useEffect(() => {
    const verifyToken = async () => {
      try {
        const res = await fetch(`${API_URL}/auth/verify-reset-token/${token}`);
        const data = await res.json();

        if (data.valid) {
          setTokenValid(true);
          setMaskedEmail(data.email);
        } else {
          setTokenValid(false);
          setError(data.message || "Invalid or expired reset link");
        }
      } catch (err) {
        setTokenValid(false);
        setError("Unable to verify reset link. Please try again.");
      } finally {
        setVerifying(false);
      }
    };

    verifyToken();
  }, [token, API_URL]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    // Validation
    if (password.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch(`${API_URL}/auth/reset-password/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      const data = await res.json();

      if (res.ok) {
        setSuccess(true);
        // Redirect to login after 3 seconds
        setTimeout(() => {
          navigate("/login");
        }, 3000);
      } else {
        setError(data.message || "Something went wrong");
      }
    } catch (err) {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-white">
      {/* Left Panel - Rich Brand Red */}
      <div className="hidden lg:flex w-1/2 relative bg-brand-red items-center justify-center overflow-hidden">
        <div
          className="absolute inset-0 opacity-10"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
          }}
        ></div>

        <div className="absolute inset-0 bg-linear-to-tr from-black/20 to-transparent"></div>

        <div className="relative z-10 text-center px-12 max-w-lg">
          <div className="mb-10 flex justify-center">
            <div className="bg-white p-6 rounded-3xl shadow-2xl shadow-black/20">
              <img
                src={Logo}
                alt="J & J Baker's Cakes"
                className="h-32 object-contain"
              />
            </div>
          </div>

          <h1 className="text-4xl font-bold mb-6 text-white tracking-tight drop-shadow-md">
            Create New Password
          </h1>
          <p className="text-lg text-red-100 font-medium leading-relaxed">
            Choose a strong password to protect your account. Make sure it's at
            least 6 characters long.
          </p>
        </div>
      </div>

      {/* Right Panel - Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-8 bg-white relative">
        <div className="w-full max-w-md relative z-10">
          {/* Mobile Logo Header */}
          <div className="text-center mb-10 lg:hidden">
            <div className="inline-block bg-white p-4 rounded-2xl shadow-lg mb-4 border border-slate-100">
              <img
                src={Logo}
                alt="J & J Baker's Cakes"
                className="h-16 object-contain"
              />
            </div>
            <h2 className="text-2xl font-bold text-slate-900">
              Reset Password
            </h2>
          </div>

          <div className="bg-white p-8 lg:p-12">
            {/* Loading State */}
            {verifying && (
              <div className="text-center py-12">
                <Loader2 className="w-12 h-12 animate-spin text-brand-red mx-auto mb-4" />
                <p className="text-slate-500">Verifying your reset link...</p>
              </div>
            )}

            {/* Invalid Token State */}
            {!verifying && !tokenValid && (
              <div className="text-center">
                <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <XCircle className="w-10 h-10 text-red-600" />
                </div>
                <h2 className="text-2xl font-bold text-slate-900 mb-3">
                  Link Expired or Invalid
                </h2>
                <p className="text-slate-500 mb-6">
                  {error ||
                    "This password reset link has expired or is invalid. Please request a new one."}
                </p>
                <Link
                  to="/forgot-password"
                  className="inline-block rounded-xl bg-brand-red px-6 py-3 text-sm font-bold text-white shadow-xl shadow-red-500/20 hover:bg-red-700 transition-all"
                >
                  Request New Link
                </Link>
              </div>
            )}

            {/* Success State */}
            {!verifying && success && (
              <div className="text-center">
                <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <CheckCircle className="w-10 h-10 text-green-600" />
                </div>
                <h2 className="text-2xl font-bold text-slate-900 mb-3">
                  Password Reset Successful!
                </h2>
                <p className="text-slate-500 mb-6">
                  Your password has been changed successfully. You can now login
                  with your new password.
                </p>
                <p className="text-sm text-slate-400">
                  Redirecting to login in a few seconds...
                </p>
              </div>
            )}

            {/* Reset Form */}
            {!verifying && tokenValid && !success && (
              <>
                <div className="text-left mb-8 hidden lg:block">
                  <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight mb-2">
                    Reset Your Password
                  </h2>
                  <p className="text-slate-500 text-sm">
                    Resetting password for{" "}
                    <strong className="text-slate-700">{maskedEmail}</strong>
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">
                  <div>
                    <label className="block text-xs font-bold text-slate-900 mb-2 uppercase tracking-wide">
                      New Password
                    </label>
                    <div className="relative group">
                      <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 group-focus-within:text-brand-red transition-colors" />
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="block w-full rounded-xl border-slate-200 bg-slate-50 py-4 pl-12 pr-12 text-slate-900 placeholder:text-slate-400 focus:border-brand-red focus:ring-4 focus:ring-brand-red/10 focus:bg-white transition-all outline-none font-medium"
                        placeholder="Enter new password"
                        minLength={6}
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
                    <p className="text-xs text-slate-400 mt-1">
                      Minimum 6 characters
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-900 mb-2 uppercase tracking-wide">
                      Confirm New Password
                    </label>
                    <div className="relative group">
                      <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 group-focus-within:text-brand-red transition-colors" />
                      <input
                        type={showConfirmPassword ? "text" : "password"}
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="block w-full rounded-xl border-slate-200 bg-slate-50 py-4 pl-12 pr-12 text-slate-900 placeholder:text-slate-400 focus:border-brand-red focus:ring-4 focus:ring-brand-red/10 focus:bg-white transition-all outline-none font-medium"
                        placeholder="Confirm new password"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setShowConfirmPassword(!showConfirmPassword)
                        }
                        className="absolute right-4 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors focus:outline-none"
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="h-5 w-5" />
                        ) : (
                          <Eye className="h-5 w-5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {error && (
                    <div className="text-sm text-red-600 bg-red-50 border-l-4 border-red-500 p-4 rounded-r-lg flex items-start gap-3">
                      <p className="font-semibold">{error}</p>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full rounded-xl bg-brand-red px-3 py-4 text-sm font-bold text-white shadow-xl shadow-red-500/20 hover:bg-red-700 hover:shadow-red-600/30 transform active:scale-[0.98] outline-none transition-all disabled:opacity-70 disabled:cursor-not-allowed mt-6 uppercase tracking-wider"
                  >
                    {loading ? (
                      <span className="flex items-center justify-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin text-white" />{" "}
                        Resetting Password...
                      </span>
                    ) : (
                      "Reset Password"
                    )}
                  </button>
                </form>
              </>
            )}

            {!success && (
              <div className="text-center mt-6">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-brand-red transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to Login
                </Link>
              </div>
            )}

            <div className="mt-8 pt-8 border-t border-slate-100 flex items-center justify-center gap-2 text-xs text-slate-400 font-medium">
              <span className="w-2 h-2 rounded-full bg-green-500"></span>
              System Operational
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
