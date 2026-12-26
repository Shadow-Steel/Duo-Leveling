package com.duoleveling.seed;

import android.app.Activity;
import android.health.connect.HealthConnectException;
import android.health.connect.HealthConnectManager;
import android.health.connect.InsertRecordsResponse;
import android.health.connect.datatypes.*;
import android.health.connect.datatypes.Record;
import android.health.connect.datatypes.units.Length;
import android.health.connect.datatypes.units.Mass;
import android.os.Bundle;
import android.os.OutcomeReceiver;
import android.util.Log;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;

/** Three weeks of a made-up player, whose last night was short and who played football yesterday. */
public class Seed extends Activity {
  static final String TAG = "SEED";
  static final int DAYS = 21;
  final ZoneId zone = ZoneId.systemDefault();
  final Instant now = Instant.now();
  final List<Record> records = new ArrayList<>();

  Metadata meta() {
    return new Metadata.Builder().build();
  }

  Instant at(LocalDate day, int hour, int minute) {
    return day.atTime(LocalTime.of(hour, minute)).atZone(zone).toInstant();
  }

  /** A night with a quarter of an hour awake in the middle, which must not count as sleep. */
  void night(Instant up, int asleep) {
    Instant bed = up.minus(Duration.ofMinutes(asleep + 15));
    Instant awake = bed.plus(Duration.ofMinutes(120));
    Instant again = awake.plus(Duration.ofMinutes(15));
    records.add(new SleepSessionRecord.Builder(meta(), bed, up)
        .setStages(List.of(
            new SleepSessionRecord.Stage(bed, awake, SleepSessionRecord.StageType.STAGE_TYPE_SLEEPING_LIGHT),
            new SleepSessionRecord.Stage(awake, again, SleepSessionRecord.StageType.STAGE_TYPE_AWAKE),
            new SleepSessionRecord.Stage(again, up, SleepSessionRecord.StageType.STAGE_TYPE_SLEEPING_DEEP)))
        .build());
  }

  @Override
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    if (state != null) return; // Android started this page again, and the numbers are in already
    LocalDate today = LocalDate.now(zone);
    for (int i = DAYS; i > 0; i--) {
      LocalDate day = today.minusDays(i);
      night(at(day, 6, 30), 426);
      records.add(new RestingHeartRateRecord.Builder(meta(), at(day, 7, 0), 57).build());
      records.add(new StepsRecord.Builder(meta(), at(day, 9, 0), at(day, 18, 0), 8200).build());
    }
    // This runs at any hour, and nothing may lie in the future.
    Instant morning = at(today, 6, 30);
    Instant soon = now.minus(Duration.ofMinutes(2));
    night(morning.isBefore(soon) ? morning : soon, 336);
    records.add(new RestingHeartRateRecord.Builder(meta(), soon, 63).build());
    Instant midnight = at(today, 0, 0);
    if (midnight.isBefore(soon)) records.add(new StepsRecord.Builder(meta(), midnight, soon, 6200).build());
    records.add(new WeightRecord.Builder(meta(), at(today.minusDays(1), 8, 0), Mass.fromGrams(81400)).build());

    Instant kickOff = at(today.minusDays(1), 17, 0);
    Instant whistle = kickOff.plus(Duration.ofMinutes(62));
    records.add(new ExerciseSessionRecord.Builder(
        meta(), kickOff, whistle, ExerciseSessionType.EXERCISE_SESSION_TYPE_SOCCER).build());
    records.add(new DistanceRecord.Builder(meta(), kickOff, whistle, Length.fromMeters(6100)).build());
    List<HeartRateRecord.HeartRateSample> beats = new ArrayList<>();
    for (int m = 0; m < 62; m++)
      beats.add(new HeartRateRecord.HeartRateSample(m % 2 == 0 ? 136 : 146, kickOff.plus(Duration.ofMinutes(m))));
    records.add(new HeartRateRecord.Builder(meta(), kickOff, whistle, beats).build());

    getSystemService(HealthConnectManager.class).insertRecords(records, getMainExecutor(),
        new OutcomeReceiver<InsertRecordsResponse, HealthConnectException>() {
          @Override
          public void onResult(InsertRecordsResponse r) {
            Log.i(TAG, "wrote " + r.getRecords().size());
            finish();
          }

          @Override
          public void onError(HealthConnectException e) {
            Log.e(TAG, "failed", e);
            finish();
          }
        });
  }
}
