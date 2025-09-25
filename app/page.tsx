
"use client";

import { Button } from "@/components/ui/button";
import Link from "next/link";
import React from "react";

export default function Home() {

  return (
    <div>
     Quantum <Link href="/injest"><Button>Injest</Button></Link>
    </div>
  );
}
