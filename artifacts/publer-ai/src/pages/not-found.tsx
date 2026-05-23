import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Home } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background">
      <div className="text-center space-y-4">
        <div className="text-7xl font-bold text-primary/20">404</div>
        <h1 className="text-2xl font-bold">Page not found</h1>
        <p className="text-muted-foreground">The page you're looking for doesn't exist.</p>
        <Button asChild className="mt-4">
          <Link href="/">
            <Home className="w-4 h-4 mr-2" />
            Go home
          </Link>
        </Button>
      </div>
    </div>
  );
}
