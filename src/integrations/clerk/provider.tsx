import { ClerkProvider } from '@clerk/tanstack-react-start'

export default function AppClerkProvider({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider
      signInFallbackRedirectUrl="/app"
      signUpFallbackRedirectUrl="/app"
      appearance={{
        variables: {
          colorPrimary: '#d8ff3e',
          colorBackground: '#0d0f10',
          colorForeground: '#f2efe6',
          colorMutedForeground: '#9aa0a3',
          colorInput: '#08090a',
          colorInputForeground: '#f2efe6',
          colorNeutral: '#f2efe6',
          colorBorder: '#2a2e30',
          colorRing: '#d8ff3e',
          colorModalBackdrop: '#08090a',
          borderRadius: '2px',
          fontFamily: "'Space Grotesk', ui-sans-serif, system-ui, sans-serif",
        },
        elements: {
          card: 'border border-white/10 shadow-2xl',
          headerTitle: 'font-semibold',
          formButtonPrimary:
            'bg-[#d8ff3e] text-black hover:bg-[#a9cc15] normal-case font-semibold rounded-[2px]',
          footerActionLink: 'text-[#d8ff3e] hover:text-[#a9cc15]',
          socialButtonsBlockButton:
            'border border-white/15 bg-[#171a1b] text-[#f2efe6] hover:bg-[#1f2324]',
          formFieldInput: 'border-white/15 bg-[#08090a] text-[#f2efe6]',
        },
      }}
    >
      {children}
    </ClerkProvider>
  )
}
