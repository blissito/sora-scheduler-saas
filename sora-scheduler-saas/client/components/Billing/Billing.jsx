import { useState, useEffect } from 'preact/hooks';
import { api } from '../../utils/api.js';

export function Billing() {
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPackages();
    checkPaymentStatus();
  }, []);

  const loadPackages = async () => {
    try {
      const response = await fetch('http://localhost:3000/api/billing/packages', {
        credentials: 'include'
      });
      const result = await response.json();
      setPackages(result.data.packages);
    } catch (error) {
      console.error('Failed to load packages:', error);
    } finally {
      setLoading(false);
    }
  };

  const checkPaymentStatus = () => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('success') === 'true') {
      alert('¡Compra exitosa! Tus créditos han sido agregados.');
      window.history.replaceState({}, '', '/billing');
    } else if (params.get('canceled') === 'true') {
      alert('Compra cancelada.');
      window.history.replaceState({}, '', '/billing');
    }
  };

  const handleBuyPackage = async (packageId) => {
    try {
      const response = await fetch('http://localhost:3000/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ packageId })
      });

      const result = await response.json();

      if (result.success && result.data.url) {
        window.location.href = result.data.url;
      } else {
        alert('Error al crear checkout');
      }
    } catch (error) {
      alert('Error: ' + error.message);
    }
  };

  const calculatePricePerCredit = (price, credits) => {
    return (price / credits).toFixed(2);
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-6">
      <div className="text-center mb-10">
        <h1 className="text-4xl font-bold text-gray-900 mb-3">Paquetes de Créditos</h1>
        <p className="text-lg text-gray-600">Elige el paquete que mejor se adapte a tus necesidades</p>
      </div>

      {/* Packages Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
        {packages.map((pkg) => (
          <div
            key={pkg._id}
            className={`bg-white rounded-xl shadow-lg p-6 relative border-2 ${
              pkg.badge ? 'border-blue-500' : 'border-gray-200'
            } hover:shadow-xl transition`}
          >
            {/* Badge */}
            {pkg.badge && (
              <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                <span className={`px-4 py-1 text-sm font-semibold rounded-full ${
                  pkg.badge === 'Popular'
                    ? 'bg-blue-500 text-white'
                    : 'bg-purple-500 text-white'
                }`}>
                  {pkg.badge}
                </span>
              </div>
            )}

            {/* Package Info */}
            <div className="text-center mt-2">
              <h3 className="text-2xl font-bold text-gray-900 mb-2">{pkg.name}</h3>
              <div className="mb-4">
                <span className="text-4xl font-bold text-gray-900">${pkg.price}</span>
              </div>
              <p className="text-lg font-semibold text-blue-600 mb-4">{pkg.credits} Créditos</p>
              <p className="text-sm text-gray-500 mb-6">
                ${calculatePricePerCredit(pkg.price, pkg.credits)} por crédito
              </p>
            </div>

            {/* Buy Button */}
            <button
              onClick={() => handleBuyPackage(pkg._id)}
              className={`w-full py-3 rounded-lg font-semibold transition ${
                pkg.badge
                  ? 'bg-blue-600 text-white hover:bg-blue-700'
                  : 'bg-gray-800 text-white hover:bg-gray-900'
              }`}
            >
              Comprar Ahora
            </button>
          </div>
        ))}
      </div>

      {/* Features */}
      <div className="bg-blue-50 rounded-xl p-8 text-center">
        <h2 className="text-2xl font-bold mb-4">¿Qué Incluyen los Créditos?</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
          <div>
            <div className="text-3xl mb-2">🎬</div>
            <h3 className="font-semibold mb-1">Videos de 5-20 segundos</h3>
            <p className="text-sm text-gray-600">5s=1cr • 10s=2cr • 15s=3cr • 20s=4cr</p>
          </div>
          <div>
            <div className="text-3xl mb-2">⏰</div>
            <h3 className="font-semibold mb-1">Programa tus Videos</h3>
            <p className="text-sm text-gray-600">Sube automáticamente a YouTube cuando quieras</p>
          </div>
          <div>
            <div className="text-3xl mb-2">♾️</div>
            <h3 className="font-semibold mb-1">Sin Expiración</h3>
            <p className="text-sm text-gray-600">Tus créditos nunca caducan, úsalos cuando quieras</p>
          </div>
        </div>
      </div>

      {/* Referral CTA */}
      <div className="bg-gradient-to-r from-purple-500 to-blue-500 rounded-xl p-8 text-center text-white mt-8">
        <h2 className="text-2xl font-bold mb-3">¿Quieres Créditos Gratis?</h2>
        <p className="mb-4">Invita a tus amigos y gana +5 créditos por cada uno que se registre</p>
        <a
          href="/referrals"
          className="inline-block bg-white text-blue-600 font-semibold px-8 py-3 rounded-lg hover:bg-gray-100 transition"
        >
          Ver Mi Código de Referidos
        </a>
      </div>
    </div>
  );
}
