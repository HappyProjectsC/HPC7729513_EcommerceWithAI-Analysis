import { useState, useEffect } from 'react';
import { personalizationService } from '../../services/personalizationService';
import './Hero.css';

export const OfferHero = () => {
  const [behaviorData, setBehaviorData] = useState(null);
  const [timeLeft, setTimeLeft] = useState({ hours: 23, minutes: 59, seconds: 45 });

  useEffect(() => {
    const fetchBehaviorData = async () => {
      try {
        const token = localStorage.getItem('token');
        if (token) {
          const data = await personalizationService.getBehaviorData();
          setBehaviorData(data);
        }
      } catch (error) {
        // Silently fail for guest users
        if (error.response?.status !== 401) {
          console.error('Error fetching behavior data:', error);
        }
      }
    };
    fetchBehaviorData();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft(prev => {
        let { hours, minutes, seconds } = prev;
        seconds--;
        if (seconds < 0) {
          seconds = 59;
          minutes--;
          if (minutes < 0) {
            minutes = 59;
            hours--;
            if (hours < 0) {
              hours = 23;
            }
          }
        }
        return { hours, minutes, seconds };
      });
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const orderCount = behaviorData?.orderCount || 0;
  const hasOrderHistory = orderCount > 0;

  return (
    <section className="hero offer-hero aggressive">
      <div className="hero-content">
        {hasOrderHistory ? (
          <>
            <div className="offer-countdown">
              <span className="countdown-label">Exclusive Deal for Valued Customer!</span>
              <div className="countdown-timer">
                {String(timeLeft.hours).padStart(2, '0')}:
                {String(timeLeft.minutes).padStart(2, '0')}:
                {String(timeLeft.seconds).padStart(2, '0')}
              </div>
              <p className="customer-message">
                Thank you for {orderCount} {orderCount === 1 ? 'order' : 'orders'}! Special deals just for you.
              </p>
              <button className="shop-now-btn">SHOP NOW - SAVE BIG!</button>
            </div>
          </>
        ) : (
          <>
            <div className="offer-countdown">
              <span className="countdown-label">Limited Time Offer Ends In:</span>
              <div className="countdown-timer">
                {String(timeLeft.hours).padStart(2, '0')}:
                {String(timeLeft.minutes).padStart(2, '0')}:
                {String(timeLeft.seconds).padStart(2, '0')}
              </div>
              <button className="shop-now-btn">SHOP NOW - SAVE BIG!</button>
            </div>
          </>
        )}
      </div>
    </section>
  );
};

