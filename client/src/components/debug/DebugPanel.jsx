import { useEffect, useState } from 'react';
import { usePersonalization } from '../../hooks/usePersonalization';
import { useAuth } from '../../hooks/useAuth';
import './DebugPanel.css';

/**
 * Debug Panel - Shows real-time personalization state
 * 
 * This component displays current UI mode, user segment, and logs
 * all state changes to help verify the UI mode fix is working.
 * 
 * Usage: Add <DebugPanel /> to App.jsx during testing
 * Remove before production deployment
 */
export const DebugPanel = () => {
    const { personalizationMode, userSegment, uiConfig, analysis, loading } = usePersonalization();
    const { user } = useAuth();
    const [logs, setLogs] = useState([]);
    const [isMinimized, setIsMinimized] = useState(false);
    const [showFullConfig, setShowFul lConfig] = useState(false);

    useEffect(() => {
        const addLog = (message, data = {}) => {
            const timestamp = new Date().toLocaleTimeString();
            setLogs(prev => [...prev.slice(-50), { timestamp, message, data }]);
        };

        // Listen for all personalization events
        const handleBehaviorChange = (e) => {
            addLog('Behavior Changed', e.detail);
        };

        const handleConfigUpdate = () => {
            addLog('Config Refreshed', {
                mode: personalizationMode,
                segment: userSegment
            });
        };

        window.addEventListener('behavior:changed', handleBehaviorChange);
        window.addEventListener('config:updated', handleConfigUpdate);

        // Log initial state
        if (personalizationMode) {
            addLog('Panel Initialized', {
                mode: personalizationMode,
                segment: userSegment,
                userId: user?.id
            });
        }

        return () => {
            window.removeEventListener('behavior:changed', handleBehaviorChange);
            window.removeEventListener('config:updated', handleConfigUpdate);
        };
    }, [personalizationMode, userSegment, user]);

    // Track mode changes
    useEffect(() => {
        if (personalizationMode) {
            setLogs(prev => [...prev, {
                timestamp: new Date().toLocaleTimeString(),
                message: 'Mode Changed',
                data: { newMode: personalizationMode }
            }]);
        }
    }, [personalizationMode]);

    if (process.env.NODE_ENV === 'production') {
        return null; // Don't show in production
    }

    return (
        <div className={`debug-panel ${isMinimized ? 'minimized' : ''}`}>
            <div className="debug-header" onClick={() => setIsMinimized(!isMinimized)}>
                <h4>🔧 Personalization Debug</h4>
                <button>{isMinimized ? '▲' : '▼'}</button>
            </div>

            {!isMinimized && (
                <div className="debug-content">
                    {/* Current State */}
                    <div className="debug-section">
                        <h5>Current State</h5>
                        <div className="debug-grid">
                            <div className="debug-item">
                                <span className="label">Mode:</span>
                                <span className={`value mode-${personalizationMode}`}>
                                    {personalizationMode || 'loading...'}
                                </span>
                            </div>
                            <div className="debug-item">
                                <span className="label">Segment:</span>
                                <span className="value">{userSegment || 'guest'}</span>
                            </div>
                            <div className="debug-item">
                                <span className="label">User:</span>
                                <span className="value">{user?.email || 'Not logged in'}</span>
                            </div>
                            <div className="debug-item">
                                <span className="label">Loading:</span>
                                <span className="value">{loading ? 'Yes' : 'No'}</span>
                            </div>
                        </div>
                    </div>

                    {/* Analysis Data */}
                    {analysis && (
                        <div className="debug-section">
                            <h5>Analysis</h5>
                            <div className="debug-grid">
                                <div className="debug-item">
                                    <span className="label">Calculated Mode:</span>
                                    <span className={`value mode-${analysis.personalizationMode}`}>
                                        {analysis.personalizationMode}
                                    </span>
                                </div>
                                <div className="debug-item">
                                    <span className="label">Price Sensitivity:</span>
                                    <span className="value">{analysis.priceSensitivity}</span>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Data Path Verification */}
                    <div className="debug-section">
                        <h5>Data Path Check</h5>
                        <div className="debug-code">
                            <div>
                                <code>uiConfig.mode:</code>
                                <span className={uiConfig?.mode === personalizationMode ? 'match' : 'mismatch'}>
                                    {uiConfig?.mode || 'undefined'}
                                </span>
                            </div>
                            <div>
                                <code>uiConfig.analysis.personalizationMode:</code>
                                <span className="match">
                                    {uiConfig?.analysis?.personalizationMode || 'undefined'}
                                </span>
                            </div>
                            <div>
                                <code>Used Mode (personalizationMode):</code>
                                <span className="match">{personalizationMode}</span>
                            </div>
                            {uiConfig?.mode !== uiConfig?.analysis?.personalizationMode && (
                                <div className="warning">
                                    ⚠️ WARNING: uiConfig.mode differs from analysis.personalizationMode
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Full Config */}
                    <div className="debug-section">
                        <h5 onClick={() => setShowFullConfig(!showFullConfig)} style={{ cursor: 'pointer' }}>
                            Full Config {showFullConfig ? '▼' : '▶'}
                        </h5>
                        {showFullConfig && (
                            <pre className="debug-code">
                                {JSON.stringify(uiConfig, null, 2)}
                            </pre>
                        )}
                    </div>

                    {/* Event Log */}
                    <div className="debug-section">
                        <h5>Event Log (Last 10)</h5>
                        <div className="debug-log">
                            {logs.slice(-10).reverse().map((log, i) => (
                                <div key={i} className="log-entry">
                                    <span className="log-time">{log.timestamp}</span>
                                    <span className="log-message">{log.message}</span>
                                    {Object.keys(log.data).length > 0 && (
                                        <pre className="log-data">{JSON.stringify(log.data, null, 2)}</pre>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Actions */}
                    <div className="debug-section">
                        <h5>Actions</h5>
                        <div className="debug-actions">
                            <button onClick={() => window.dispatchEvent(new Event('behavior:changed'))}>
                                Trigger Config Refresh
                            </button>
                            <button onClick={() => setLogs([])}>
                                Clear Logs
                            </button>
                            <button onClick={() => {
                                console.log('Current Personalization State:', {
                                    mode: personalizationMode,
                                    segment: userSegment,
                                    uiConfig,
                                    analysis
                                });
                            }}>
                                Log to Console
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
