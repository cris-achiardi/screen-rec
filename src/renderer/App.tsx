import React from 'react';

const App: React.FC = () => {
  return (
    <div className="h-screen bg-gray-900 text-white flex items-center justify-center">
      <div className="text-center">
        <h1 className="text-4xl font-bold mb-4">ScreenRec Pro</h1>
        <p className="text-gray-400">Screen + Webcam Recording up to 4K</p>
        <div className="mt-8 space-x-4">
          <button className="px-6 py-2 bg-red-600 rounded-lg hover:bg-red-700 transition-colors">
            Start Recording
          </button>
          <button className="px-6 py-2 bg-gray-700 rounded-lg hover:bg-gray-600 transition-colors">
            Settings
          </button>
        </div>
      </div>
    </div>
  );
};

export default App;