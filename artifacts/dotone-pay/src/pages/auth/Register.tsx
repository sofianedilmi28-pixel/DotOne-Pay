import { Link, useLocation } from "wouter";
import { Button, Input, Label, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";

export function Register() {
  const [, setLocation] = useLocation();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLocation("/");
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4 relative overflow-hidden">
      <div className="absolute top-[-20%] right-[-10%] w-[50%] h-[50%] bg-primary/20 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-20%] left-[-10%] w-[50%] h-[50%] bg-accent/10 rounded-full blur-[120px] pointer-events-none" />
      
      <Card className="w-full max-w-md border-border/50 bg-card/50 backdrop-blur-xl relative z-10 shadow-2xl">
        <CardHeader className="space-y-2 text-center pb-6">
          <div className="flex items-center justify-center gap-2 text-primary font-bold text-2xl tracking-tight mb-4">
            <div className="w-8 h-8 rounded bg-primary flex items-center justify-center">
              <div className="w-3 h-3 bg-background rounded-full" />
            </div>
            DotOne
          </div>
          <CardTitle className="text-2xl">Create an account</CardTitle>
          <p className="text-sm text-muted-foreground">Join the next generation of global finance</p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">First name</Label>
                <Input id="firstName" required className="bg-secondary/50 border-secondary focus:bg-background" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Last name</Label>
                <Input id="lastName" required className="bg-secondary/50 border-secondary focus:bg-background" />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" placeholder="name@example.com" required className="bg-secondary/50 border-secondary focus:bg-background" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" required className="bg-secondary/50 border-secondary focus:bg-background" />
            </div>
            <Button type="submit" className="w-full h-12 text-base mt-2 font-semibold">Sign Up</Button>
          </form>
          
          <div className="mt-6 text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link href="/login" className="block inline">
              <span className="text-primary hover:underline cursor-pointer">Log in</span>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
