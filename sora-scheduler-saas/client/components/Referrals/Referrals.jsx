import { useState, useEffect } from 'preact/hooks';
import { api } from '../../utils/api';

export default function Referrals() {
  const [stats, setStats] = useState(null);
  const [referrals, setReferrals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [statsRes, listRes] = await Promise.all([
        api.get('/api/referrals/me'),
        api.get('/api/referrals/list')
      ]);

      setStats(statsRes.data);
      setReferrals(listRes.data.referrals);
    } catch (error) {
      console.error('Error loading referrals:', error);
    } finally {
      setLoading(false);
    }
  };

  const copyLink = () => {
    if (stats?.link) {
      navigator.clipboard.writeText(stats.link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const shareWhatsApp = () => {
    const text = `¡Únete a Sora Scheduler y recibe 10 créditos gratis! Usa mi código: ${stats.code}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text + '\n' + stats.link)}`, '_blank');
  };

  const shareTwitter = () => {
    const text = `¡Únete a Sora Scheduler y recibe 10 créditos gratis!`;
    window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(stats.link)}`, '_blank');
  };

  if (loading) {
    return <div className="p-4">Cargando...</div>;
  }

  return (
    <div className="max-w-4xl mx-auto p-6">
      <h1 className="text-3xl font-bold mb-6">Programa de Referidos</h1>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-gray-600 text-sm mb-2">Tu Código</h3>
          <p className="text-2xl font-bold text-blue-600">{stats?.code}</p>
        </div>
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-gray-600 text-sm mb-2">Amigos Invitados</h3>
          <p className="text-2xl font-bold text-green-600">{stats?.totalReferred}</p>
        </div>
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-gray-600 text-sm mb-2">Créditos Ganados</h3>
          <p className="text-2xl font-bold text-purple-600">{stats?.creditsEarned}</p>
        </div>
      </div>

      {/* Share Section */}
      <div className="bg-white rounded-lg shadow p-6 mb-8">
        <h2 className="text-xl font-semibold mb-4">Comparte tu Link</h2>

        <div className="flex gap-2 mb-4">
          <input
            type="text"
            value={stats?.link || ''}
            readOnly
            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg bg-gray-50"
          />
          <button
            onClick={copyLink}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
          >
            {copied ? '✓ Copiado' : 'Copiar'}
          </button>
        </div>

        <div className="flex gap-3">
          <button
            onClick={shareWhatsApp}
            className="flex-1 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition"
          >
            WhatsApp
          </button>
          <button
            onClick={shareTwitter}
            className="flex-1 px-4 py-2 bg-blue-400 text-white rounded-lg hover:bg-blue-500 transition"
          >
            Twitter
          </button>
        </div>
      </div>

      {/* Referrals List */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-xl font-semibold mb-4">Tus Referidos</h2>

        {referrals.length === 0 ? (
          <p className="text-gray-500 text-center py-8">
            Aún no has invitado a nadie. ¡Comparte tu link para empezar!
          </p>
        ) : (
          <div className="space-y-3">
            {referrals.map(ref => (
              <div key={ref.id} className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
                <div>
                  <p className="font-medium">{ref.email}</p>
                  <p className="text-sm text-gray-500">
                    Registrado: {new Date(ref.registeredAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-green-600">+{ref.earnedCredits} créditos</p>
                  <span className={`text-xs px-2 py-1 rounded ${
                    ref.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
                  }`}>
                    {ref.status === 'completed' ? 'Completado' : 'Pendiente'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* How it works */}
      <div className="bg-blue-50 rounded-lg p-6 mt-8">
        <h3 className="font-semibold mb-3">¿Cómo Funciona?</h3>
        <ul className="space-y-2 text-sm text-gray-700">
          <li>• Comparte tu código o link de referidos</li>
          <li>• Tu amigo se registra y recibe <strong>10 créditos gratis</strong></li>
          <li>• Tú recibes <strong>+5 créditos</strong> inmediatamente</li>
          <li>• ¡Sin límites! Invita a todos los que quieras</li>
        </ul>
      </div>
    </div>
  );
}
