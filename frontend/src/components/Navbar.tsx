'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { removeToken, getUser, isAdmin } from '@/lib/auth';

export default function Navbar() {
  const router = useRouter();
  const user = getUser();

  const logout = () => {
    removeToken();
    router.push('/login');
  };

  return (
    <nav className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between">
      <Link href="/dashboard" className="text-xl font-bold text-blue-600">배드민턴 기록</Link>
      <div className="flex items-center gap-4 text-sm">
        <Link href="/records" className="hover:text-blue-600">내 기록</Link>
        <Link href="/records/submit" className="hover:text-blue-600">기록 제출</Link>
        <Link href="/competitions" className="hover:text-blue-600">대회</Link>
        <Link href="/badges" className="hover:text-blue-600">뱃지</Link>
        <Link href="/points" className="hover:text-blue-600">포인트</Link>
        <Link href="/ranking" className="hover:text-blue-600">랭킹</Link>
        {isAdmin() && <Link href="/admin" className="text-red-600 hover:text-red-800">관리자</Link>}
        <span className="text-gray-500">{user?.name}</span>
        <button onClick={logout} className="text-gray-400 hover:text-gray-600">로그아웃</button>
      </div>
    </nav>
  );
}
