package app.personal;

import android.content.Context;
import android.health.connect.AggregateRecordsGroupedByDurationResponse;
import android.health.connect.AggregateRecordsRequest;
import android.health.connect.HealthConnectException;
import android.health.connect.HealthConnectManager;
import android.health.connect.TimeInstantRangeFilter;
import android.health.connect.datatypes.StepsRecord;
import android.os.OutcomeReceiver;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.function.Consumer;
import org.json.JSONArray;
import org.json.JSONObject;

/** The steps Android counted by itself, for each day as the app has them: from six in the morning to six the next. */
final class Counted {
  static final String MAY = "android.permission.health.READ_STEPS";
  private static final int TURN = 6;

  static void days(Context context, int days, Consumer<JSONArray> then) {
    HealthConnectManager health = context.getSystemService(HealthConnectManager.class);
    if (health == null) return;
    ZoneId here = ZoneId.systemDefault();
    LocalDate today = Instant.now().atZone(here).minusHours(TURN).toLocalDate();
    Instant from = today.minusDays(days - 1).atTime(TURN, 0).atZone(here).toInstant();
    AggregateRecordsRequest<Long> ask = new AggregateRecordsRequest.Builder<Long>(new TimeInstantRangeFilter.Builder().setStartTime(from).setEndTime(Instant.now()).build())
        .addAggregationType(StepsRecord.STEPS_COUNT_TOTAL).build();
    health.aggregateGroupByDuration(ask, Duration.ofDays(1), context.getMainExecutor(), new OutcomeReceiver<List<AggregateRecordsGroupedByDurationResponse<Long>>, HealthConnectException>() {
      @Override public void onResult(List<AggregateRecordsGroupedByDurationResponse<Long>> all) {
        JSONArray told = new JSONArray();
        try {
          for (AggregateRecordsGroupedByDurationResponse<Long> day : all) {
            Long count = day.get(StepsRecord.STEPS_COUNT_TOTAL);
            if (count != null && count > 0) told.put(new JSONObject().put("date", day.getStartTime().atZone(here).toLocalDate().toString()).put("count", count));
          }
        } catch (org.json.JSONException e) {
          return;
        }
        then.accept(told);
      }
      @Override public void onError(HealthConnectException e) {
        android.util.Log.w("PersonalApp", "No steps", e);
      }
    });
  }
}
