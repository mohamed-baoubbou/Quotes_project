import React from "react";
import { useNavigate } from "react-router-dom";
import { ShieldOff, Clock, Lock } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const BannedPage: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const ban = user?.ban;
  const isPermanent = !ban?.until;

  // Days remaining for temporary bans
  const daysRemaining = ban?.until
    ? Math.max(0, Math.ceil((new Date(ban.until).getTime() - Date.now()) / 86_400_000))
    : null;

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-[#1e2d40] flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-lg">

        {/* Icon */}
        <div className="flex justify-center mb-8">
          <div className="w-24 h-24 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center">
            <ShieldOff className="w-12 h-12 text-red-400" />
          </div>
        </div>

        {/* Card */}
        <div className="bg-[#253545] rounded-2xl border border-red-500/20 shadow-2xl p-8 text-center">
          <h1 className="text-3xl font-bold text-white mb-2">Account Suspended</h1>

          {isPermanent ? (
            <>
              <div className="flex items-center justify-center gap-2 mt-4 mb-6">
                <Lock className="w-4 h-4 text-red-400" />
                <span className="text-red-400 font-semibold text-sm uppercase tracking-widest">
                  Permanent Ban
                </span>
              </div>
              <p className="text-gray-300 text-base leading-relaxed mb-6">
                You are banned and cannot access your account.
                Your access has been permanently revoked by an administrator.
              </p>
            </>
          ) : (
            <>
              <div className="flex items-center justify-center gap-2 mt-4 mb-6">
                <Clock className="w-4 h-4 text-amber-400" />
                <span className="text-amber-400 font-semibold text-sm uppercase tracking-widest">
                  Temporary Ban
                </span>
              </div>
              <p className="text-gray-300 text-base leading-relaxed mb-2">
                You are banned for{" "}
                <span className="text-amber-300 font-bold">
                  {daysRemaining === 1 ? "1 day" : `${daysRemaining} days`}
                </span>
                .
              </p>
              <p className="text-gray-500 text-sm mb-6">
                Ban expires:{" "}
                <span className="text-gray-400 font-medium">
                  {new Date(ban!.until!).toLocaleDateString("en-US", {
                    weekday: "long",
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })}
                </span>
              </p>
            </>
          )}

          {/* Reason */}
          {ban?.reason && (
            <div className="bg-[#1e2d40] border border-[#2e4258] rounded-xl px-4 py-3 mb-8 text-left">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-1">
                Reason
              </p>
              <p className="text-gray-300 text-sm">{ban.reason}</p>
            </div>
          )}

          <p className="text-gray-500 text-xs mb-8">
            If you believe this is a mistake, please contact the platform administrator.
          </p>

          <button
            onClick={handleLogout}
            className="w-full py-3 rounded-xl font-semibold text-sm bg-red-500/10 text-red-400
                       border border-red-500/20 hover:bg-red-500/20 transition-colors"
          >
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
};

export default BannedPage;
