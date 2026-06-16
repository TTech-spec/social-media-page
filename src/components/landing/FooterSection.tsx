import logoPinpost from "@/assets/logo-pinpost.png";

export function FooterSection() {
  return (
    <footer className="border-t border-border py-16">
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex flex-col items-center text-center gap-4">
          <div className="flex items-center gap-2">
            <img src={logoPinpost} alt="Social Page" className="h-8 w-auto" />
            <span className="text-base font-semibold tracking-tight text-foreground">Social Page</span>
          </div>
          <p className="text-sm text-muted-foreground max-w-md">
            A free team workspace for planning, previewing, scheduling and publishing social posts across every platform.
          </p>
          <p className="text-xs text-muted-foreground/60 mt-4">
            © {new Date().getFullYear()} Social Page. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
