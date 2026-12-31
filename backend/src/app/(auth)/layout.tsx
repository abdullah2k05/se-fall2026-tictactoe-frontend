/** Narrow, centred column shared by the sign-in screens. */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return <div className="mx-auto w-full max-w-[24rem] py-4 sm:py-10">{children}</div>;
}
