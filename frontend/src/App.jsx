import React, { useState } from 'react';
import { TopNav } from './components/TopNav';
import { ValidatorModule } from './components/ValidatorModule';
import { GeneratorModule } from './components/GeneratorModule';
import { FakeAddressModule } from './components/FakeAddressModule';
import { About } from './components/About';
import { ToastProvider } from './components/ui/RetroToast';

function App() {
  const [activeTab, setActiveTab] = useState('GENERATOR');
  const [validatorSeed, setValidatorSeed] = useState(null);

  function handleSendToValidator(formattedLines) {
    setValidatorSeed({ id: Date.now(), text: formattedLines });
    setActiveTab('VALIDATOR');
  }

  return (
    <div className="min-h-screen flex flex-col bg-surface industrial-canvas">
      <TopNav activeTab={activeTab} setActiveTab={setActiveTab} />

      <main className="flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
        <ToastProvider>
          <div className="max-w-6xl mx-auto">
            <section className={activeTab === 'GENERATOR' ? 'block' : 'hidden'} aria-hidden={activeTab !== 'GENERATOR'}>
              <GeneratorModule onSendToValidator={handleSendToValidator} />
            </section>
            <section className={activeTab === 'VALIDATOR' ? 'block' : 'hidden'} aria-hidden={activeTab !== 'VALIDATOR'}>
              <ValidatorModule incomingSeed={validatorSeed} />
            </section>
            <section className={activeTab === 'FAKE_ADDRESS' ? 'block' : 'hidden'} aria-hidden={activeTab !== 'FAKE_ADDRESS'}>
              <FakeAddressModule />
            </section>
            <section className={activeTab === 'ABOUT' ? 'block' : 'hidden'} aria-hidden={activeTab !== 'ABOUT'}>
              <About />
            </section>
          </div>
        </ToastProvider>
      </main>
    </div>
  );
}

export default App;
