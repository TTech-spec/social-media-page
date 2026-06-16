import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { SocialCarousel } from "./SocialCarousel";
import logoPinpost from "@/assets/logo-pinpost.png";


export function HeroSection() {
  const { user } = useAuth();
  const ctaLink = user ? "/editor" : "/login";

  return (
    <section className="relative overflow-hidden pt-20 pb-24 md:pt-28 md:pb-32">
      {/* Blue tint layer */}
      <div
        className="absolute inset-0 top-[30%]"
        style={{
          background: "linear-gradient(180deg, transparent 0%, oklch(0.94 0.04 230) 25%, oklch(0.94 0.04 230) 75%, transparent 100%)",
        }}
      />
      {/* Dot grid layer with gradient mask */}
      <div
        className="absolute inset-0 top-[30%]"
        style={{
          backgroundImage: `radial-gradient(circle, oklch(0.60 0.14 230 / 0.6) 1px, transparent 1px)`,
          backgroundSize: "22px 22px",
          maskImage: "radial-gradient(ellipse 100% 70% at 50% 55%, black 30%, transparent 75%)",
          WebkitMaskImage: "radial-gradient(ellipse 100% 70% at 50% 55%, black 30%, transparent 75%)",
        }}
      />

      <div className="relative mx-auto max-w-6xl px-6">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mx-auto mb-6 flex items-center justify-center gap-3">
            <img src={logoPinpost} alt="Social Page" className="h-12 md:h-16 w-auto" />
            <span className="text-2xl md:text-3xl font-semibold tracking-tight text-foreground">Social Page</span>
          </div>
          <h1
            className="text-4xl font-semibold tracking-tight text-foreground opacity-0 animate-fade-up md:text-6xl"
            style={{ lineHeight: 1.1, letterSpacing: "-0.03em", textWrap: "balance" }}
          >
            Plan, preview, and schedule your team's social posts
          </h1>

          <p
            className="mx-auto mt-6 max-w-xl text-lg text-muted-foreground opacity-0 animate-fade-up-delay"
            style={{ textWrap: "pretty" }}
          >
            Shared workspaces, real platform previews, AI assist, and scheduled publishing — across Instagram, LinkedIn, X, and Facebook. Completely free.
          </p>

          <div className="mt-10 flex items-center justify-center gap-4 opacity-0 animate-fade-up-delay">
            <Button variant="hero" size="xl" asChild>
              <Link to={ctaLink}>
                {user ? "Open editor" : "Get started — it's free"}
                <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </div>

      <div className="relative">
        <SocialCarousel />
      </div>
    </section>
  );
}
