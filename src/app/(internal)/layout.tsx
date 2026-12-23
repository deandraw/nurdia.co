import { AppStoreProvider } from "@/lib/store/AppStoreContext";

export default function InternalLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <AppStoreProvider>{children}</AppStoreProvider>;
}
