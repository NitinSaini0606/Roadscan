import Footer from "../components/Footer";
import Hero from "../components/Hero";
import HowItWorks from "../components/HowItWorks";
import Limitations from "../components/Limitations";
import Navbar from "../components/Navbar";
import DetectionWorkspace from "../components/DetectionWorkspace";

function HomePage() {
  return (
    <div className="min-h-screen overflow-hidden bg-ink-950 text-slate-100">
      <Navbar />
      <main>
        <Hero />
        <DetectionWorkspace />
        <HowItWorks />
        <Limitations />
      </main>
      <Footer />
    </div>
  );
}

export default HomePage;
