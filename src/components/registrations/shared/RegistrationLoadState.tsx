import Link from 'next/link';

// Loading spinner / not-found message for the overview and edit pages.
export function RegistrationLoadState({ loading, error, what = 'registration', back = { href: '/dashboard/registrations', label: 'Back to Registration List' } }: {
  loading: boolean; error: boolean; what?: string; back?: { href: string; label: string };
}) {
  return (
    <div className="flex min-h-[60vh] w-full flex-col items-center justify-center gap-4">
      {loading ? (
        <>
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-[#3e8914] border-t-transparent" />
          <p className="text-sm font-medium text-gray-500">Loading {what}...</p>
        </>
      ) : (
        <>
          <p className="text-sm font-bold text-red-600">{error ? `This ${what} was not found or could not be loaded.` : `This ${what} was not found.`}</p>
          <Link href={back.href} className="bg-[#3e8914] px-4 py-2 text-xs font-bold text-white hover:bg-[#347311]">
            {back.label}
          </Link>
        </>
      )}
    </div>
  );
}
