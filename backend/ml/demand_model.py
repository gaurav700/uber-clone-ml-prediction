"""
Ride Demand Prediction ML Pipeline
Uses historical trip data with feature engineering to predict demand heatmap
"""
import json
import math
import random
from datetime import datetime, timedelta

# Simulated ML model (no TensorFlow needed to run standalone)
# In production: uses TensorFlow/Keras model trained on historical data

class RideDemandPredictor:
    def __init__(self):
        # Simulated trained weights for demand zones
        self.zone_base_demand = {
            "downtown": 0.85,
            "airport": 0.70,
            "suburbs": 0.40,
            "mall": 0.55,
            "stadium": 0.30,
            "hospital": 0.45,
            "university": 0.60,
        }
        # Time-of-day multipliers (hour -> multiplier)
        self.time_multipliers = self._build_time_multipliers()
        # Day-of-week multipliers
        self.day_multipliers = [0.7, 0.8, 0.9, 1.0, 1.1, 1.3, 1.2]  # Mon-Sun
        
    def _build_time_multipliers(self):
        """Simulate learned time patterns from historical data"""
        multipliers = {}
        for h in range(24):
            if 7 <= h <= 9:   # Morning rush
                multipliers[h] = 1.4
            elif 12 <= h <= 13:  # Lunch
                multipliers[h] = 1.2
            elif 17 <= h <= 19:  # Evening rush
                multipliers[h] = 1.5
            elif 22 <= h <= 23:  # Late night
                multipliers[h] = 1.1
            elif 0 <= h <= 4:   # Dead hours
                multipliers[h] = 0.3
            else:
                multipliers[h] = 0.8
        return multipliers
    
    def engineer_features(self, timestamp, zone, weather="clear", events=None):
        """Feature engineering pipeline"""
        dt = datetime.fromtimestamp(timestamp / 1000) if timestamp > 1e10 else datetime.fromtimestamp(timestamp)
        
        features = {
            "hour": dt.hour,
            "day_of_week": dt.weekday(),
            "is_weekend": 1 if dt.weekday() >= 5 else 0,
            "is_rush_hour": 1 if (7 <= dt.hour <= 9 or 17 <= dt.hour <= 19) else 0,
            "zone_base": self.zone_base_demand.get(zone, 0.5),
            "weather_factor": {"clear": 1.0, "rain": 1.3, "snow": 1.5, "hot": 0.9}.get(weather, 1.0),
            "event_factor": 1.5 if events else 1.0,
            "hour_sin": math.sin(2 * math.pi * dt.hour / 24),
            "hour_cos": math.cos(2 * math.pi * dt.hour / 24),
            "day_sin": math.sin(2 * math.pi * dt.weekday() / 7),
            "day_cos": math.cos(2 * math.pi * dt.weekday() / 7),
        }
        return features
    
    def predict(self, timestamp, zone, weather="clear", events=None):
        """
        Simulate TensorFlow model inference
        In production: model.predict(np.array([feature_vector]))
        """
        features = self.engineer_features(timestamp, zone, weather, events)
        
        # Simulated neural network forward pass
        base = features["zone_base"]
        time_mult = self.time_multipliers.get(features["hour"], 0.8)
        day_mult = self.day_multipliers[features["day_of_week"]]
        weather_mult = features["weather_factor"]
        event_mult = features["event_factor"]
        
        # Combine features (simulating dense layer outputs)
        raw_score = base * time_mult * day_mult * weather_mult * event_mult
        
        # Add noise (simulating model uncertainty)
        noise = random.gauss(0, 0.05)
        demand_score = max(0.0, min(1.0, raw_score + noise))
        
        # Confidence interval (simulating dropout-based uncertainty)
        confidence = 0.85 + random.uniform(-0.1, 0.1)
        
        return {
            "zone": zone,
            "demand_score": round(demand_score, 3),
            "confidence": round(confidence, 3),
            "predicted_rides": int(demand_score * 50 * random.uniform(0.9, 1.1)),
            "features": features,
            "timestamp": datetime.now().isoformat()
        }
    
    def predict_all_zones(self, timestamp=None, weather="clear", events=None):
        """Predict demand for all zones simultaneously"""
        ts = timestamp or datetime.now().timestamp()
        results = {}
        for zone in self.zone_base_demand.keys():
            results[zone] = self.predict(ts, zone, weather, events)
        return results

    def generate_training_sample(self):
        """Generate a sample historical data point for the pipeline demo"""
        zones = list(self.zone_base_demand.keys())
        now = datetime.now()
        random_past = now - timedelta(hours=random.randint(0, 720))
        
        return {
            "timestamp": random_past.isoformat(),
            "zone": random.choice(zones),
            "actual_rides": random.randint(2, 45),
            "weather": random.choice(["clear", "rain", "snow", "hot"]),
            "has_event": random.random() > 0.85,
            "completed_trip": random.random() > 0.1,
            "surge_multiplier": round(random.uniform(1.0, 2.5), 2)
        }


if __name__ == "__main__":
    predictor = RideDemandPredictor()
    
    print("=== Ride Demand Prediction Pipeline ===\n")
    
    # Feature engineering demo
    ts = datetime.now().timestamp()
    features = predictor.engineer_features(ts, "downtown", "rain")
    print("Feature Engineering Output:")
    print(json.dumps(features, indent=2))
    
    print("\n=== Zone Demand Predictions ===")
    predictions = predictor.predict_all_zones(weather="rain")
    for zone, pred in predictions.items():
        bar = "█" * int(pred["demand_score"] * 20)
        print(f"{zone:12} | {bar:<20} | {pred['demand_score']:.3f} | {pred['predicted_rides']} rides")
    
    print("\n=== Training Data Sample ===")
    for _ in range(3):
        sample = predictor.generate_training_sample()
        print(json.dumps(sample, indent=2))
