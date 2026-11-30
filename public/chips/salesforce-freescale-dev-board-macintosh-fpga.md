---
title: "Salesforce: Turning an Obscure Dev Board Into a Macintosh"
description: "Hardware hacker Brian Benchoff built 'Salesforce,' an Artix-7 FPGA PCI card that interfaces with an obscure Freescale evaluation board to recreate a cycle-accurate classic Macintosh."
canonical: https://www.trendingtechdaily.com/chips/salesforce-freescale-dev-board-macintosh-fpga
last-updated: 2026-11-29
---

# Salesforce: Turning an Obscure Dev Board Into a Macintosh

*By TrendingTech Hardware Desk · November 29, 2026 · 3 min read · Category: [Silicon & Foundries](https://www.trendingtechdaily.com/chips)*

> Hardware hacker Brian Benchoff built 'Salesforce,' an Artix-7 FPGA PCI card that interfaces with an obscure Freescale evaluation board to recreate a cycle-accurate classic Macintosh.

In an era where vintage computing preservation often relies on software abstraction layers running atop multi-gigahertz x86 or ARM workstations, hardware hacker Brian Benchoff has charted a far more tactile, bare-metal path. Dubbed "Salesforce"—an intentional, tongue-in-cheek nod to enterprise software—the project transforms an obscure Freescale development board into an authentic classic Apple Macintosh through a custom-designed PCI expansion card powered by an AMD/Xilinx Artix-7 FPGA.

As detailed in [Brian Benchoff's Salesforce project documentation](https://bbenchoff.com/pages/Salesforce.html), the initiative solves a perennial challenge in vintage digital archaeology: how to accurately recreate the peculiar timing, memory arbitration, and proprietary peripheral silicon of late-1980s personal computers without relying on high-latency software emulation. While software emulators like Mini vMac and Basilisk II are capable of running classic System 6 and System 7 binaries, they cannot replicate the electrical characteristics, deterministic bus cycles, and hardware-level video raster generation that defined early Apple microcomputers.

The foundation of the project leverages a Freescale (now NXP) evaluation platform equipped with a standard 32-bit PCI slot. Rather than using an off-the-shelf single-board computer, Benchoff engineered a custom printed circuit board populated with an [AMD Xilinx Artix-7 FPGA](https://www.amd.com/en/products/adaptive-socs-and-fpgas/fpga/artix-7.html). Within the programmable logic fabric, Benchoff synthesizes the foundational components of the classic Macintosh architecture. This includes the Versatile Interface Adapter (VIA 6522), sound generation logic, display controllers, and timing circuits originally handled by proprietary Apple ASICs and PALs.

Building physical hardware bridges for vintage silicon presents significant engineering hurdles. Modern FPGAs operate at 3.3V or lower logic levels and lack native 5V tolerance, requiring dedicated level-shifting and robust impedance control to interface cleanly across standard PCI signaling boundaries. Furthermore, recreating Apple's display pipeline demanded cycle-exact synchronization to output pixel-perfect monochrome video signals that conform to period-accurate CRT scan rates while converting gracefully to contemporary displays.

The Salesforce card illustrates a growing trend within open-source embedded systems engineering: hardware-level preservation. Projects like the [MiSTer FPGA open-source preservation platform](https://mister-devel.github.io/MkDocs_MiSTer/) have proven that gateware implementations are the gold standard for preserving computing history before original silicon falls victim to electrolytic capacitor leakage, trace corrosion, and silicon degradation. Benchoff's architecture pushes that concept further by mating reprogrammable logic directly with real-world bus topologies rather than trapping it inside self-contained emulators.

By repurposing surplus industrial dev boards into specialized retrocomputing hardware, Salesforce demonstrates that digital preservation does not always require bespoke, boutique compute modules. With thoughtful board layout, precise HDL design, and an appreciation for computing heritage, modern FPGA fabrics can resurrect computing's golden age with clock-for-clock authenticity.

## Primary Sources

- [Salesforce: Turning a Freescale Dev Board into a Macintosh | Benchoff Design Portfolio](https://bbenchoff.com/pages/Salesforce.html) (bbenchoff.com)
- [Artix-7 FPGA Family Overview](https://www.amd.com/en/products/adaptive-socs-and-fpgas/fpga/artix-7.html) (AMD / Xilinx)
- [MiSTer FPGA Documentation & Architecture](https://mister-devel.github.io/MkDocs_MiSTer/) (MiSTer Devel Team)

---
[Agent Index (llms.txt)](https://www.trendingtechdaily.com/llms.txt) · [More in Silicon & Foundries](https://www.trendingtechdaily.com/chips)