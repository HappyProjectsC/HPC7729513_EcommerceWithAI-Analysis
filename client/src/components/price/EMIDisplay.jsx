import { useState } from 'react';
import './EMIDisplay.css';

export const EMIDisplay = ({ price, showCalculator = false }) => {
  const [tenure, setTenure] = useState(6);
  const [interestRate] = useState(0); // 0% interest for simplicity

  const calculateEMI = () => {
    if (interestRate === 0) {
      return Math.round(price / tenure);
    }
    const monthlyRate = interestRate / 12 / 100;
    const emi = (price * monthlyRate * Math.pow(1 + monthlyRate, tenure)) / 
                (Math.pow(1 + monthlyRate, tenure) - 1);
    return Math.round(emi);
  };

  const emiAmount = calculateEMI();
  const tenures = [3, 6, 9, 12];

  return (
    <div className="emi-display">
      <div className="emi-header">
        <span className="emi-icon">💳</span>
        <h4 className="emi-title">Easy EMI Options</h4>
      </div>
      {showCalculator ? (
        <div className="emi-calculator">
          <div className="emi-tenure-selector">
            <label>Select Tenure:</label>
            <div className="emi-tenure-buttons">
              {tenures.map((t) => (
                <button
                  key={t}
                  className={`emi-tenure-btn ${tenure === t ? 'active' : ''}`}
                  onClick={() => setTenure(t)}
                >
                  {t} Months
                </button>
              ))}
            </div>
          </div>
          <div className="emi-result">
            <span className="emi-amount">₹{emiAmount.toLocaleString()}/month</span>
            <span className="emi-note">0% interest • {tenure} months</span>
          </div>
        </div>
      ) : (
        <div className="emi-simple">
          <span className="emi-amount-simple">Starting from ₹{Math.round(price / 12).toLocaleString()}/month</span>
          <span className="emi-note-simple">0% interest on select products</span>
        </div>
      )}
    </div>
  );
};

