import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import Header from "./header";
import { useAuth } from "../context/AuthContext";
import { Loader2, Save, X, Camera, Plus, Trash2 } from "lucide-react";
import { useRef } from "react";

const API = "http://localhost:5000";

const UserEdit: React.FC = () => {
    const { user, isAuthenticated, updateUser } = useAuth();
    const navigate = useNavigate();

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);

    const [formData, setFormData] = useState({
        firstName: "",
        lastName: "",
        bio: "",
        country: "",
        avatar: "",
        gender: "",
        email: "",
        zipCode: "",
        city: "",
        stateProvince: "",
        dobYear: "",
        dobMonth: "",
        dobDay: "",
    });

    useEffect(() => {
        if (!isAuthenticated) return;
        const fetchUserData = async () => {
            try {
                const token = localStorage.getItem("token");
                const res = await axios.get(`${API}/api/users/${user?._id}/profile`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                
                const profileUser = res.data.user;
                setFormData({
                    firstName: profileUser.firstName || "",
                    lastName: profileUser.lastName || "",
                    bio: profileUser.bio || "",
                    country: profileUser.country || "",
                    avatar: profileUser.avatar || "",
                    gender: profileUser.gender || "",
                    email: profileUser.email || "", 
                    zipCode: profileUser.zipCode || "",
                    city: profileUser.city || "",
                    stateProvince: profileUser.stateProvince || "",
                    dobYear: profileUser.dobYear || "",
                    dobMonth: profileUser.dobMonth || "",
                    dobDay: profileUser.dobDay || "",
                });
            } catch (err) {
                console.error("Failed to fetch fresh user data", err);
                setError("Unable to load profile data.");
            } finally {
                setLoading(false);
            }
        };

        if (user) {
            fetchUserData();
        } else {
            // Give useAuth a moment to resolve
            setTimeout(() => {
                if (!localStorage.getItem("token")) navigate("/login");
            }, 500);
        }
    }, [isAuthenticated, navigate, user]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setSelectedFile(file);
            const objectUrl = URL.createObjectURL(file);
            setPreviewUrl(objectUrl);
        }
    };

    const handleRemovePhoto = () => {
        setSelectedFile(null);
        setPreviewUrl("/profile.png");
        setFormData({ ...formData, avatar: "/profile.png" });
        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setError(null);

        try {
            const token = localStorage.getItem("token");
            const data = new FormData();
            
            // Append binary file if selected
            if (selectedFile) {
                data.append("avatar", selectedFile);
            }

            // Append other fields
            data.append("firstName", formData.firstName);
            data.append("lastName", formData.lastName);
            data.append("bio", formData.bio);
            data.append("avatar", formData.avatar); // Send current avatar (could be /profile.png for removal)
            data.append("country", formData.country);
            data.append("gender", formData.gender);
            data.append("zipCode", formData.zipCode);
            data.append("city", formData.city);
            data.append("stateProvince", formData.stateProvince);
            data.append("dobYear", formData.dobYear !== "" ? String(formData.dobYear) : "");
            data.append("dobMonth", formData.dobMonth !== "" ? String(formData.dobMonth) : "");
            data.append("dobDay", formData.dobDay !== "" ? String(formData.dobDay) : "");

            const res = await axios.put(`${API}/api/users/profile`, data, {
                headers: { 
                    Authorization: `Bearer ${token}`,
                    // Content-Type is set automatically by axios when passing FormData
                }
            });

            // Update global auth context so header avatar updates immediately
            if (res.data.user) {
                updateUser(res.data.user);
            }

            navigate(`/user/show/${user?._id}`);
        } catch (err: any) {
             setError(err.response?.data?.message || "An error occurred while updating.");
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
          <div className="min-h-screen bg-[#faf9f6]">
            <Header />
            <div className="flex justify-center items-center h-[60vh]">
                <Loader2 className="w-8 h-8 animate-spin text-[#283d58]" />
            </div>
          </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#faf9f6] pb-20">
            <Header />
            
            <main className="max-w-[70rem] mx-auto px-4 md:px-8 mt-12 mb-16">
                <div className="bg-white rounded-[2rem] p-8 md:p-12 shadow-[0_4px_25px_-5px_rgba(0,0,0,0.05)] border border-gray-100 relative">
                    <div className="mb-10 border-b border-gray-100 pb-6 flex items-center justify-between">
                        <div className="flex flex-col mx-auto ">
                            <h1 className="text-3xl font-bold text-[#1f2937]" style={{ fontFamily: "'Dancing Script', cursive" }}>Edit Profile</h1>
                            <p className="text-gray-500 text-sm mt-2">Update your personal information and how others see you.</p>
                        </div>
                    </div>

                    {error && (
                        <div className="bg-red-50 text-red-600 p-4 rounded-xl text-sm font-medium mb-8">
                            {error}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-8">
                        {/* Avatar Settings */}
                        <div className="flex flex-col items-center gap-6">
                            <div className="relative group cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                                <img 
                                    src={previewUrl || (formData.avatar && formData.avatar !== "" ? formData.avatar : "/profile.png")} 
                                    className="w-32 h-32 rounded-full object-cover shadow-md border-4 border-white bg-gray-50 transition-all duration-300 group-hover:opacity-90"
                                    alt="Avatar Preview"
                                />
                                <div className="absolute bottom-1 right-1 bg-[#283d58] p-2 rounded-full text-white shadow-lg cursor-pointer hover:bg-[#1f2f45] transition-transform hover:scale-110 duration-200">
                                    <Camera className="w-5 h-5" />
                                </div>
                                <div className="absolute inset-0 flex items-center justify-center bg-black/20 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                                    <p className="text-white text-xs font-bold uppercase tracking-wider"></p>
                                </div>
                            </div>
                            
                            <input 
                                type="file"
                                ref={fileInputRef}
                                onChange={handleFileChange}
                                accept="image/*"
                                className="hidden"
                            />

                            <div className="text-center">
                                <h3 className="text-sm font-semibold text-gray-700">Profile Picture</h3>
                                <p className="text-xs text-gray-400 mt-1">Recommended: Square image, max 5MB</p>
                                
                                {(previewUrl ? previewUrl !== "/profile.png" : (formData.avatar && formData.avatar !== "/profile.png")) && (
                                    <button 
                                        type="button"
                                        onClick={handleRemovePhoto}
                                        className="mt-4 flex items-center justify-center gap-2 text-xs font-bold text-red-500 hover:text-red-700 transition-colors mx-auto"
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                        Remove Photo
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Name Fields */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">First Name</label>
                                <input 
                                    type="text"
                                    name="firstName"
                                    value={formData.firstName}
                                    onChange={handleChange}
                                    required
                                    className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#283d58] transition-all text-sm"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">Last Name</label>
                                <input 
                                    type="text"
                                    name="lastName"
                                    value={formData.lastName}
                                    onChange={handleChange}
                                    required
                                    className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#283d58] transition-all text-sm"
                                />
                            </div>
                        </div>

                        {/* Immutable Security Fields */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className="block text-sm font-semibold text-gray-400 mb-2">Email Address (Locked)</label>
                                <input 
                                    type="email"
                                    value={formData.email}
                                    disabled
                                    className="w-full px-4 py-3 rounded-xl border border-gray-100 bg-gray-100 text-gray-400 cursor-not-allowed text-sm"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-gray-400 mb-2">Password (Locked)</label>
                                <input 
                                    type="password"
                                    value="********"
                                    disabled
                                    className="w-full px-4 py-3 rounded-xl border border-gray-100 bg-gray-100 text-gray-400 cursor-not-allowed text-sm font-mono tracking-widest"
                                />
                            </div>
                        </div>

                        {/* Bio Field */}
                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-2">Bio</label>
                            <textarea 
                                name="bio"
                                value={formData.bio}
                                onChange={handleChange}
                                rows={4}
                                maxLength={300}
                                placeholder="Tell us a bit about yourself..."
                                className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#283d58] transition-all text-sm resize-none"
                            />
                            <p className="text-xs text-right text-gray-400 mt-1">{formData.bio.length} / 300</p>
                        </div>

                        {/* Additional Details Fields */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">Country</label>
                                <input 
                                    type="text"
                                    name="country"
                                    value={formData.country}
                                    onChange={handleChange}
                                    placeholder="Morocco"
                                    className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#283d58] transition-all text-sm"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">Gender</label>
                                <select 
                                    name="gender"
                                    value={formData.gender}
                                    onChange={handleChange}
                                    className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#283d58] transition-all text-sm appearance-none"
                                >
                                    <option value="">Prefer not to say</option>
                                    <option value="male">Male</option>
                                    <option value="female">Female</option>
                                    <option value="other">Other</option>
                                </select>
                            </div>
                        </div>

                        {/* Location Details */}
                        <div className="pt-4 border-t border-gray-100">
                            <h3 className="text-lg font-bold text-gray-800 mb-6">Location Details</h3>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">City</label>
                                    <input 
                                        type="text"
                                        name="city"
                                        value={formData.city}
                                        onChange={handleChange}
                                        placeholder="Casablanca"
                                        className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#283d58] transition-all text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">State / Province</label>
                                    <input 
                                        type="text"
                                        name="stateProvince"
                                        value={formData.stateProvince}
                                        onChange={handleChange}
                                        placeholder="CS"
                                        className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#283d58] transition-all text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">ZIP Code (US Only)</label>
                                    <input 
                                        type="text"
                                        name="zipCode"
                                        value={formData.zipCode}
                                        onChange={handleChange}
                                        placeholder="90210"
                                        className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#283d58] transition-all text-sm"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Privacy & Date of Birth */}
                        <div className="md:col-span-2 flex flex-col items-center">
                            

                            <div className="flex flex-col mx-auto">
                                <h3 className="text-sm font-bold text-gray-800 mb-4">Date of Birth</h3>
                                <div className="flex gap-3">
                                    <select 
                                        name="dobDay"
                                        value={formData.dobDay}
                                        onChange={handleChange}
                                        className="flex-1 px-3 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#283d58] transition-all text-sm appearance-none"
                                    >
                                        <option value="">Day</option>
                                        {[...Array(31)].map((_, i) => (
                                            <option key={i+1} value={i+1}>{i+1}</option>
                                        ))}
                                    </select>
                                    <select 
                                        name="dobMonth"
                                        value={formData.dobMonth}
                                        onChange={handleChange}
                                        className="flex-1 px-3 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#283d58] transition-all text-sm appearance-none"
                                    >
                                        <option value="">Month</option>
                                        {[...Array(12)].map((_, i) => (
                                            <option key={i+1} value={i+1}>{new Date(0, i).toLocaleString('en-US', {month: 'short'})}</option>
                                        ))}
                                    </select>
                                    <select 
                                        name="dobYear"
                                        value={formData.dobYear}
                                        onChange={handleChange}
                                        className="flex-1 px-3 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#283d58] transition-all text-sm appearance-none"
                                    >
                                        <option value="">Year</option>
                                        {[...Array(100)].map((_, i) => {
                                            const year = new Date().getFullYear() - i;
                                            return <option key={year} value={year}>{year}</option>;
                                        })}
                                    </select>
                                </div>
                            </div>
                        </div>

                        {/* Submit Actions */}
                        <div className="flex gap-4 items-center justify-end pt-6 border-t border-gray-100">
                            <button 
                                type="button"
                                onClick={() => navigate(-1)}
                                className="px-6 py-3 rounded-xl font-semibold text-sm transition-colors text-gray-500 hover:text-gray-800 hover:bg-gray-100"
                            >
                                Cancel
                            </button>
                            <button 
                                type="submit"
                                disabled={saving}
                                className="flex items-center gap-2 px-8 py-3 rounded-xl font-semibold text-sm transition-all bg-[#283d58] text-white hover:bg-[#1f2f45] hover:shadow-lg disabled:opacity-70"
                            >
                                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                                Save Changes
                            </button>
                        </div>
                    </form>
                </div>
            </main>
        </div>
    );
};

export default UserEdit;
