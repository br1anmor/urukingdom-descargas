import { MotionConfig, motion } from 'motion/react'
import { Download } from 'lucide-react'
import Hall from './Hall'

// Funcionará cuando exista una release en urukingdom-descargas con un archivo de este nombre.
const DOWNLOAD_URL = 'https://github.com/br1anmor/urukingdom-descargas/releases/latest/download/UruKingdomSurvivor-Setup.exe'

// Para cambiar el logo basta con reemplazar este archivo.
const LOGO = './img/logo.webp'

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <main className="relative flex min-h-svh flex-col items-center justify-center overflow-hidden px-5 py-10 text-center">
        <Hall />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgb(11_6_7/0.35),transparent_45%,rgb(11_6_7/0.8))]" />

        <motion.h1
          initial={{ opacity: 0, scale: 1.3, filter: 'blur(14px)' }}
          animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
          transition={{ duration: 1.3, ease: 'easeOut' }}
          className="relative"
        >
          <span className="logo">
            <img src={LOGO} alt="UruKingdom Survivor" width="1100" height="759" className="h-auto w-[min(90vw,34rem,80svh)]" />
            {/* Destello que recorre las letras. */}
            <span className="shine" style={{ maskImage: `url(${LOGO})` }} aria-hidden />
          </span>
        </motion.h1>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.9, duration: 0.6 }}
          className="relative mt-10 flex flex-col items-center"
        >
          <a href={DOWNLOAD_URL} className="download">
            <Download className="size-6" aria-hidden />
            Descargar
          </a>
          <p className="mt-4 text-sm tracking-[0.25em] text-parchment/75">Windows 10/11 x64</p>
        </motion.div>
      </main>
    </MotionConfig>
  )
}
