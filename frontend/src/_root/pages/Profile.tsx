import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  Mail, Edit3, ArrowLeft,
  GraduationCap, BookOpen, Shield,
} from 'lucide-react';
import { PageLoader } from '@/components/shared';
import { useTranslation } from 'react-i18next';
import { useUserContext } from '@/context/userContext';
import { useGetUserById } from '@/lib/react-query/queriesAndMutations';
import { getInitials, isLecturerRole, isAdminRole } from '@/lib/utils';

const ProfilePage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user: currentUser } = useUserContext();

  const { t } = useTranslation();
  const profileUserId = id || currentUser.id;
  const isOwnProfile = !id || id === currentUser.id;

  const { data: profileData, isPending: isLoadingUser } = useGetUserById(profileUserId);

  if (isLoadingUser && !profileData) return <PageLoader />;

  const displayName  = profileData?.name  || (isOwnProfile ? currentUser.name  : 'Unknown User');
  const displayEmail = profileData?.email || (isOwnProfile ? currentUser.email : '');
  const displayBio   = profileData?.bio   || (isOwnProfile ? currentUser.bio   : '');
  const displayUsername = profileData?.username || (isOwnProfile ? currentUser.username : '');
  const initials = getInitials(displayName || '?');

  const profileRoles: string[] = Array.isArray(profileData?.roles)
    ? (profileData!.roles as string[])
    : [];
  const isProfileAdmin    = isAdminRole(profileRoles);
  const isProfileLecturer = !isProfileAdmin && isLecturerRole(profileRoles);
  const isProfileStudent  = !isProfileAdmin && !isProfileLecturer;

  // Determine whether to show the avatar image
  const avatarUrl = profileData?.imageUrl || (isOwnProfile ? currentUser.imageUrl : '');
  const showAvatar = !!avatarUrl && avatarUrl.trim() !== '';

  return (
    <div className="min-h-full bg-[#F8FAFC] dark:bg-slate-900">
      {/* Top nav bar */}
      <div className="sticky top-0 z-10 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-700 px-6 py-3.5">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
          >
            <ArrowLeft size={16} /> {t('profile.back')}
          </button>
          {isOwnProfile && (
            <Link
              to={`/update-profile/${currentUser.id}`}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-[#0057A8] dark:text-blue-400 bg-[#0057A8]/8 dark:bg-[#0057A8]/20 hover:bg-[#0057A8]/12 transition-colors"
            >
              <Edit3 size={13} /> {t('profile.editProfile')}
            </Link>
          )}
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-6 py-4 flex flex-col gap-3">
        {/* Profile card */}
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
          {/* Cover */}
          <div className="h-20" style={{ background: 'linear-gradient(135deg, #0057A8 0%, #0057A8 100%)' }} />

          <div className="px-5 pb-5">
            <div className="flex items-end justify-between -mt-7 mb-4">
              {/* Avatar */}
              <div
                className="w-16 h-16 rounded-2xl border-4 border-white dark:border-slate-800 flex items-center justify-center text-white text-xl font-bold shadow-md overflow-hidden"
                style={{ background: '#0057A8' }}
              >
                {showAvatar ? (
                  <img
                    src={avatarUrl}
                    alt={displayName}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = 'none';
                    }}
                  />
                ) : (
                  <span>{initials}</span>
                )}
              </div>
            </div>

            {/* Name + role badges */}
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">{displayName}</h1>
              {isProfileAdmin && (
                <span className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900">
                  <Shield size={10} /> Admin
                </span>
              )}
              {isProfileLecturer && (
                <span className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300">
                  <BookOpen size={10} /> Giảng viên
                </span>
              )}
              {isProfileStudent && profileRoles.length > 0 && (
                <span className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400">
                  <GraduationCap size={10} /> Sinh viên
                </span>
              )}
            </div>

            {displayUsername && (
              <p className="text-sm text-slate-400 dark:text-slate-500 mt-0.5">@{displayUsername}</p>
            )}

            {displayBio && (
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed max-w-lg">
                {displayBio}
              </p>
            )}

            <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-xs text-slate-400 dark:text-slate-500">
              {displayEmail && (
                <span className="flex items-center gap-1">
                  <Mail size={11} /> {displayEmail}
                </span>
              )}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default ProfilePage;
