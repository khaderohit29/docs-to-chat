"use client";

import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useState, Suspense } from "react";
import Image from "next/image";
import { Loader2, X } from "lucide-react";
import { signUp, signIn } from "@/lib/auth-client";
import { toast } from "sonner";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";

function SignUpContent() {
	const [firstName, setFirstName] = useState("");
	const [lastName, setLastName] = useState("");
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [passwordConfirmation, setPasswordConfirmation] = useState("");
	const [image, setImage] = useState<File | null>(null);
	const [imagePreview, setImagePreview] = useState<string | null>(null);
	const router = useRouter();
	const searchParams = useSearchParams();
	const [loading, setLoading] = useState(false);

	const getSafeRedirect = () => {
		const redirectParam = searchParams.get("redirect");
		if (!redirectParam || !redirectParam.startsWith("/")) {
			return "/";
		}
		return redirectParam;
	};

	const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (file) {
			setImage(file);
			const reader = new FileReader();
			reader.onloadend = () => {
				setImagePreview(reader.result as string);
			};
			reader.readAsDataURL(file);
		}
	};

	return (
		<Card className="z-50 rounded-md rounded-t-none max-w-md">
			<CardHeader>
				<CardTitle className="text-lg md:text-xl">Sign Up</CardTitle>
				<CardDescription className="text-xs md:text-sm">
					Enter your information to create an account
				</CardDescription>
			</CardHeader>
			<CardContent>
				<div className="grid gap-4">
					<Button
						variant="outline"
						className="w-full gap-2"
						disabled={loading}
						onClick={async () => {
							await signIn.social(
								{
									provider: "google",
									callbackURL: getSafeRedirect()
								},
								{
									onRequest: (ctx) => {
										setLoading(true);
									},
									onResponse: (ctx) => {
										setLoading(false);
									},
								},
							);
						}}
					>
						<svg xmlns="http://www.w3.org/2000/svg" width="0.98em" height="1em" viewBox="0 0 256 262">
							<path fill="#4285F4" d="M255.878 133.451c0-10.734-.871-18.567-2.756-26.69H130.55v48.448h71.947c-1.45 12.04-9.283 30.172-26.69 42.356l-.244 1.622l38.755 30.023l2.685.268c24.659-22.774 38.875-56.282 38.875-96.027"></path>
							<path fill="#34A853" d="M130.55 261.1c35.248 0 64.839-11.605 86.453-31.622l-41.196-31.913c-11.024 7.688-25.82 13.055-45.257 13.055c-34.523 0-63.824-22.773-74.269-54.25l-1.531.13l-40.298 31.187l-.527 1.465C35.393 231.798 79.49 261.1 130.55 261.1"></path>
							<path fill="#FBBC05" d="M56.281 156.37c-2.756-8.123-4.351-16.827-4.351-25.82c0-8.994 1.595-17.697 4.206-25.82l-.073-1.73L15.26 71.312l-1.335.635C5.077 89.644 0 109.517 0 130.55s5.077 40.905 13.925 58.602z"></path>
							<path fill="#EB4335" d="M130.55 50.479c24.514 0 41.05 10.589 50.479 19.438l36.844-35.974C195.245 12.91 165.798 0 130.55 0C79.49 0 35.393 29.301 13.925 71.947l42.211 32.783c10.59-31.477 39.891-54.251 74.414-54.251"></path>
						</svg>
						Sign up with Google
					</Button>

					<Button
						type="submit"
						className="w-full"
						disabled
						onClick={async () => {
							await signUp.email({
								email,
								password,
								name: `${firstName} ${lastName}`,
								image: image ? await convertImageToBase64(image) : "",
								callbackURL: "/verification-pending",
								fetchOptions: {
									onResponse: () => {
										setLoading(false);
									},
									onRequest: () => {
										setLoading(true);
									},
									onError: (ctx) => {
										toast.error(ctx.error.message);
									},
									onSuccess: async (ctx) => {
										const status =
											ctx.data?.user?.accountStatus ??
											ctx.data?.session?.user?.accountStatus ??
											"pending";
										if (status !== "approved") {
											toast.info(
												"Your account is awaiting approval from an administrator."
											);
											router.push("/verification-pending");
											return;
										}
										router.push("/");
									},
								},
							});
						}}
					>
						{loading ? (
							<Loader2 size={16} className="animate-spin" />
						) : (
							"Create an account"
						)}
					</Button>

					<div className="relative">
						<div className="absolute inset-0 flex items-center">
							<Separator />
						</div>
						<div className="relative flex justify-center text-xs uppercase">
							<span className="bg-card px-2 text-muted-foreground">Or</span>
						</div>
					</div>

					<div className="grid grid-cols-2 gap-4">
						<div className="grid gap-2">
							<Label htmlFor="first-name">First name</Label>
							<Input
								id="first-name"
								placeholder="Max"
								required
								onChange={(e) => {
									setFirstName(e.target.value);
								}}
								value={firstName}
							/>
						</div>
						<div className="grid gap-2">
							<Label htmlFor="last-name">Last name</Label>
							<Input
								id="last-name"
								placeholder="Robinson"
								required
								onChange={(e) => {
									setLastName(e.target.value);
								}}
								value={lastName}
							/>
						</div>
					</div>
					<div className="grid gap-2">
						<Label htmlFor="email">Email</Label>
						<div className="flex items-center gap-2">
							<Input
								id="email"
								type="email"
								placeholder="m@example.com"
								required
								disabled
								onChange={(e) => {
									setEmail(e.target.value);
								}}
								value={email}
								className="flex-1"
							/>
							<Badge variant="outline">Coming soon</Badge>
						</div>
					</div>
					<div className="grid gap-2">
						<Label htmlFor="password">Password</Label>
						<div className="flex items-center gap-2">
							<Input
								id="password"
								type="password"
								value={password}
								disabled
								onChange={(e) => setPassword(e.target.value)}
								autoComplete="new-password"
								placeholder="Password"
								className="flex-1"
							/>
							<Badge variant="outline">Coming soon</Badge>
						</div>
					</div>
					<div className="grid gap-2">
						<Label htmlFor="password">Confirm Password</Label>
						<div className="flex items-center gap-2">
							<Input
								id="password_confirmation"
								type="password"
								value={passwordConfirmation}
								disabled
								onChange={(e) => setPasswordConfirmation(e.target.value)}
								autoComplete="new-password"
								placeholder="Confirm Password"
								className="flex-1"
							/>
							<Badge variant="outline">Coming soon</Badge>
						</div>
					</div>
					<div className="grid gap-2">
						<Label htmlFor="image">Profile Image (optional)</Label>
						<div className="flex items-end gap-4">
							{imagePreview && (
								<div className="relative w-16 h-16 rounded-sm overflow-hidden">
									<Image
										src={imagePreview}
										alt="Profile preview"
										layout="fill"
										objectFit="cover"
									/>
								</div>
							)}
							<div className="flex items-center gap-2 w-full">
								<Input
									id="image"
									type="file"
									accept="image/*"
									onChange={handleImageChange}
									className="w-full"
								/>
								{imagePreview && (
									<X
										className="cursor-pointer"
										onClick={() => {
											setImage(null);
											setImagePreview(null);
										}}
									/>
								)}
							</div>
						</div>
					</div>
				</div>
			</CardContent>
          <CardFooter>
				<div className="flex flex-col items-center w-full border-t pt-4 space-y-2">
					<p className="text-center text-xs text-muted-foreground">
						Already have an account?{" "}
						<Link
							href="/sign-in"
							className="underline text-primary hover:text-primary/80"
						>
							Sign in
						</Link>
					</p>
				
				</div>
			</CardFooter>
		</Card>
	);
}

export default function SignUp() {
	return (
		<Suspense fallback={
			<Card className="z-50 rounded-md rounded-t-none max-w-md">
				<CardHeader>
					<div className="h-6 bg-muted rounded w-24 animate-pulse" />
					<div className="h-4 bg-muted rounded w-56 mt-2 animate-pulse" />
				</CardHeader>
				<CardContent>
					<div className="grid gap-4">
						<div className="h-10 bg-muted rounded animate-pulse" />
						<div className="h-10 bg-muted rounded animate-pulse" />
						<div className="relative">
							<div className="absolute inset-0 flex items-center">
								<Separator />
							</div>
							<div className="relative flex justify-center text-xs uppercase">
								<span className="bg-card px-2 text-muted-foreground">Or</span>
							</div>
						</div>
						<div className="grid grid-cols-2 gap-4">
							<div className="space-y-2">
								<div className="h-4 bg-muted rounded w-20 animate-pulse" />
								<div className="h-10 bg-muted rounded animate-pulse" />
							</div>
							<div className="space-y-2">
								<div className="h-4 bg-muted rounded w-20 animate-pulse" />
								<div className="h-10 bg-muted rounded animate-pulse" />
							</div>
						</div>
						<div className="space-y-2">
							<div className="h-4 bg-muted rounded w-16 animate-pulse" />
							<div className="h-10 bg-muted rounded animate-pulse" />
						</div>
						<div className="space-y-2">
							<div className="h-4 bg-muted rounded w-20 animate-pulse" />
							<div className="h-10 bg-muted rounded animate-pulse" />
						</div>
						<div className="space-y-2">
							<div className="h-4 bg-muted rounded w-32 animate-pulse" />
							<div className="h-10 bg-muted rounded animate-pulse" />
						</div>
						<div className="space-y-2">
							<div className="h-4 bg-muted rounded w-40 animate-pulse" />
							<div className="h-10 bg-muted rounded animate-pulse" />
						</div>
					</div>
				</CardContent>
				<CardFooter>
					<div className="flex flex-col items-center w-full border-t pt-4 space-y-2">
						<div className="h-4 bg-muted rounded w-48 animate-pulse" />
					</div>
				</CardFooter>
			</Card>
		}>
			<SignUpContent />
		</Suspense>
	);
}

async function convertImageToBase64(file: File): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onloadend = () => resolve(reader.result as string);
		reader.onerror = reject;
		reader.readAsDataURL(file);
	});
}